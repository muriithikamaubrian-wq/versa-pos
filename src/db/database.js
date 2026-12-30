// Local SQLite persistence. Everything the app does — checkout, inventory,
// customers, reports — reads and writes through here. No backend, no sync;
// this file IS the offline-first data layer.

import * as SQLite from 'expo-sqlite';
import { getActiveTheme } from '../theme/themes';

let db;

export async function getDb() {
  if (!db) {
    db = await SQLite.openDatabaseAsync('versa.db');
  }
  return db;
}

// Bumped to 6:
//  - new `profiles` table: each device-local user (name, photo, an
//    auto-assigned color, and a role of 'host' | 'cashier'). This is the
//    foundation for per-person sales attribution and the profile QR/scan
//    flow — no other table references it yet.
//
// Previous bump (5):
//  - order_items now snapshot product_id + category at sale time, so Reports
//    stays accurate even if a product's category or name changes later.
//  - orders gained is_manual_entry, to separate real product sales from the
//    account-adjustment "orders" created when you log a debt from Customers.
//  - customer_history gained due_date, for debt due dates.
//  - foreign keys are now actually enforced (PRAGMA foreign_keys = ON) so the
//    ON DELETE behaviors below are real, not just documentation.
// NOTE: like every version bump before it, this DROPS and recreates all
// tables — existing data will be wiped on first run after this update.
const SCHEMA_VERSION = 6;

export async function initDatabase() {
  const database = await getDb();

  const { user_version: currentVersion } = await database.getFirstAsync('PRAGMA user_version');
  if (currentVersion < SCHEMA_VERSION) {
    await database.execAsync(`
      DROP TABLE IF EXISTS stock_history;
      DROP TABLE IF EXISTS customer_history;
      DROP TABLE IF EXISTS order_items;
      DROP TABLE IF EXISTS orders;
      DROP TABLE IF EXISTS customers;
      DROP TABLE IF EXISTS products;
      DROP TABLE IF EXISTS categories;
      DROP TABLE IF EXISTS profiles;
    `);
  }

  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL DEFAULT 'Other',
      price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 10
    );

    CREATE TABLE IF NOT EXISTS stock_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      change_qty INTEGER NOT NULL,
      resulting_stock INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT 'Stock added'
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      deposit REAL NOT NULL DEFAULT 0,
      owed REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL,
      created_at TEXT NOT NULL,
      total REAL NOT NULL,
      payment_type TEXT NOT NULL DEFAULT 'cash', -- 'cash' | 'mobile_money' | 'debt'
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      is_manual_entry INTEGER NOT NULL DEFAULT 0 -- 1 = account adjustment from Customers tab, not a real product sale
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Uncategorized',
      price REAL NOT NULL,
      qty INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customer_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL, -- 'debt' | 'payment' | 'deposit'
      due_date TEXT -- only meaningful for type = 'debt'
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      photo_uri TEXT,
      color_hex TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'cashier', -- 'host' | 'cashier'
      created_at TEXT NOT NULL
    );

    -- Simple key/value store for app preferences (e.g. the active theme).
    -- Deliberately NOT tied to SCHEMA_VERSION: a version bump drops every
    -- table above, and a settings change is never worth wiping sales data.
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  const columns = await database.getAllAsync('PRAGMA table_info(products)');
  if (!columns.some((c) => c.name === 'code_type')) {
    await database.execAsync('ALTER TABLE products ADD COLUMN code_type TEXT');
  }
  await database.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

// ---------- Products ----------
export async function getProducts() {
  const database = await getDb();
  return database.getAllAsync('SELECT * FROM products ORDER BY name ASC');
}

export async function addProduct({ name, code, category, price, stock, low_stock_threshold }) {
  const database = await getDb();
  await database.runAsync(
    'INSERT INTO products (name, code, category, price, stock, low_stock_threshold) VALUES (?, ?, ?, ?, ?, ?)',
    [name, code, category || 'Other', Number(price) || 0, Number(stock) || 0, Number(low_stock_threshold) || 10]
  );
}

export async function findProductByCode(code) {
  const database = await getDb();
  return database.getFirstAsync('SELECT * FROM products WHERE code = ?', [code]);
}

export async function adjustStock(productId, delta) {
  const database = await getDb();
  await database.runAsync('UPDATE products SET stock = MAX(0, stock + ?) WHERE id = ?', [delta, productId]);
}

export async function deleteProduct(productId) {
  const database = await getDb();
  await database.runAsync('DELETE FROM products WHERE id = ?', [productId]);
}

// ---------- Orders ----------

// Order codes are formatted as: [2-digit sequence for today][DD][MM][YY]
// e.g. "03190726" = the 3rd real sale today, 19 Jul 2026.
// Manual account-adjustment "orders" (is_manual_entry = 1) are excluded from
// the count so they don't throw off the sequence number of actual sales.
async function nextOrderCode(database, date = new Date()) {
  const rows = await database.getAllAsync('SELECT created_at FROM orders WHERE is_manual_entry = 0');
  const todayStr = date.toDateString();
  const countToday = rows.filter((r) => new Date(r.created_at).toDateString() === todayStr).length;
  const seq = String((countToday + 1) % 100).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  return `${seq}${dd}${mm}${yy}`;
}

// Looks up each item's current product record (for the stock safety check
// and to snapshot its category at sale time), without yet writing anything.
async function enrichItemsWithCategory(database, items) {
  const enriched = [];
  for (const item of items) {
    let product = null;
    if (item.productId) {
      product = await database.getFirstAsync('SELECT * FROM products WHERE id = ?', [item.productId]);
      if (product && product.stock < item.qty) {
        throw new Error(`Cannot sell ${item.qty} of ${item.name}. Only ${product.stock} left in stock!`);
      }
    }
    enriched.push({ ...item, category: product ? product.category : 'Uncategorized' });
  }
  return enriched;
}

export async function createOrder(items, paymentType = 'cash', customerId = null, dueDate = null) {
  const database = await getDb();
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const now = new Date();
  const createdAt = now.toISOString();

  const enriched = await enrichItemsWithCategory(database, items);
  const orderCode = await nextOrderCode(database, now);

  const orderId = await database.withTransactionAsync(async () => {
    const result = await database.runAsync(
      'INSERT INTO orders (order_code, created_at, total, payment_type, customer_id, is_manual_entry) VALUES (?, ?, ?, ?, ?, 0)',
      [orderCode, createdAt, total, paymentType, customerId]
    );
    const id = result.lastInsertRowId;

    for (const item of enriched) {
      await database.runAsync(
        'INSERT INTO order_items (order_id, product_id, product_name, category, price, qty) VALUES (?, ?, ?, ?, ?, ?)',
        [id, item.productId || null, item.name, item.category, item.price, item.qty]
      );
      if (item.productId) {
        await database.runAsync('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?', [item.qty, item.productId]);
      }
    }

    if (paymentType === 'debt' && customerId) {
      const today = new Date().toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
      await database.runAsync('UPDATE customers SET owed = owed + ? WHERE id = ?', [total, customerId]);
      await addCustomerHistory(customerId, today, `Sale on credit — ${orderCode}`, total, 'debt', dueDate);
    }

    return id;
  });

  return orderId;
}

export async function getOrders() {
  const database = await getDb();
  const orders = await database.getAllAsync('SELECT * FROM orders ORDER BY created_at DESC');
  for (const order of orders) {
    order.items = await database.getAllAsync('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  }
  return orders;
}

export async function getOrderById(orderId) {
  const database = await getDb();
  const order = await database.getFirstAsync('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) return null;
  order.items = await database.getAllAsync('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
  return order;
}

// Used when an order is re-opened in Checkout for editing. Fully reverses the
// original order's effect on stock and customer debt, then re-applies the new
// items/payment as if it were a fresh sale — all in one transaction, so
// nothing is ever left half-reversed. This is the function that keeps
// Inventory and Reports honest when you go back and adjust a past sale.
export async function updateOrderAndReapply(orderId, newItems, paymentType, customerId, dueDate = null) {
  const database = await getDb();

  const order = await database.getFirstAsync('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw new Error('Original order not found — it may have already been edited or removed.');
  const oldItems = await database.getAllAsync('SELECT * FROM order_items WHERE order_id = ?', [orderId]);

  // Validate the new items against stock AFTER accounting for what this
  // order will give back, so editing "the same 2 units" of a low-stock item
  // doesn't falsely fail the safety check.
  const stockGivenBack = {};
  for (const item of oldItems) {
    if (item.product_id) stockGivenBack[item.product_id] = (stockGivenBack[item.product_id] || 0) + item.qty;
  }
  const enrichedNew = [];
  const newTotal = newItems.reduce((sum, i) => sum + i.price * i.qty, 0);
  for (const item of newItems) {
    let product = null;
    if (item.productId) {
      product = await database.getFirstAsync('SELECT * FROM products WHERE id = ?', [item.productId]);
      const effectiveStock = (product ? product.stock : 0) + (stockGivenBack[item.productId] || 0);
      if (product && effectiveStock < item.qty) {
        throw new Error(`Cannot sell ${item.qty} of ${item.name}. Only ${effectiveStock} available once this edit is applied.`);
      }
    }
    enrichedNew.push({ ...item, category: product ? product.category : 'Uncategorized' });
  }

  await database.withTransactionAsync(async () => {
    // 1. Give back the stock this order originally took.
    for (const item of oldItems) {
      if (item.product_id) {
        await database.runAsync('UPDATE products SET stock = stock + ? WHERE id = ?', [item.qty, item.product_id]);
      }
    }

    // 2. Undo its effect on customer debt, if any.
    if (order.payment_type === 'debt' && order.customer_id) {
      await database.runAsync('UPDATE customers SET owed = MAX(0, owed - ?) WHERE id = ?', [order.total, order.customer_id]);
      const today = new Date().toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
      await addCustomerHistory(order.customer_id, today, `Order ${order.order_code} adjusted — previous credit reversed`, order.total, 'payment');
    }

    // 3. Replace the line items and re-apply stock deduction for the new ones.
    await database.runAsync('DELETE FROM order_items WHERE order_id = ?', [orderId]);
    for (const item of enrichedNew) {
      await database.runAsync(
        'INSERT INTO order_items (order_id, product_id, product_name, category, price, qty) VALUES (?, ?, ?, ?, ?, ?)',
        [orderId, item.productId || null, item.name, item.category, item.price, item.qty]
      );
      if (item.productId) {
        await database.runAsync('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?', [item.qty, item.productId]);
      }
    }

    // 4. Update the order record itself.
    await database.runAsync(
      'UPDATE orders SET total = ?, payment_type = ?, customer_id = ? WHERE id = ?',
      [newTotal, paymentType, customerId, orderId]
    );

    // 5. Re-apply the new debt effect, if any.
    if (paymentType === 'debt' && customerId) {
      await database.runAsync('UPDATE customers SET owed = owed + ? WHERE id = ?', [newTotal, customerId]);
      const today = new Date().toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
      await addCustomerHistory(customerId, today, `Order ${order.order_code} adjusted — credit re-applied`, newTotal, 'debt', dueDate);
    }
  });

  return orderId;
}

// ---------- Customers ----------
export async function getCustomers() {
  const database = await getDb();
  const customers = await database.getAllAsync('SELECT * FROM customers ORDER BY name ASC');
  for (const customer of customers) {
    customer.history = await database.getAllAsync(
      'SELECT * FROM customer_history WHERE customer_id = ? ORDER BY date DESC',
      [customer.id]
    );
  }
  return customers;
}

export async function addCustomer({ name, phone, deposit, owed }) {
  const database = await getDb();
  const result = await database.runAsync(
    'INSERT INTO customers (name, phone, deposit, owed) VALUES (?, ?, ?, ?)',
    [name, phone || '', Number(deposit) || 0, Number(owed) || 0]
  );
  const customerId = result.lastInsertRowId;
  const today = new Date().toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });

  if (Number(deposit) > 0) {
    await addCustomerHistory(customerId, today, 'Deposit added', Number(deposit), 'deposit');
  }
  if (Number(owed) > 0) {
    await addCustomerHistory(customerId, today, 'Hire purchase balance', Number(owed), 'debt');
  }
  return customerId;
}

export async function deleteCustomer(customerId) {
  const database = await getDb();
  // Orders keep their history (customer_id is set to NULL by the FK) so past
  // sales/reports figures aren't lost — only the customer_history log and
  // the customer record itself go away.
  await database.runAsync('DELETE FROM customers WHERE id = ?', [customerId]);
}

export async function addCustomerHistory(customerId, date, description, amount, type, dueDate = null) {
  const database = await getDb();
  await database.runAsync(
    'INSERT INTO customer_history (customer_id, date, description, amount, type, due_date) VALUES (?, ?, ?, ?, ?, ?)',
    [customerId, date, description, amount, type, dueDate]
  );
}

// Adds a deposit, debt, or payment transaction to an EXISTING customer,
// updating their running deposit/owed balance and logging it to history.
// type: 'deposit' adds to deposit. 'debt' adds to owed. 'payment' reduces owed.
// dueDate (optional, only used for type = 'debt') is a plain date string, e.g. '2026-08-15'.
export async function addCustomerTransaction(customerId, type, amount, description, dueDate = null) {
  const database = await getDb();
  const amt = Number(amount) || 0;
  const today = new Date().toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });

  if (type === 'deposit') {
    await database.runAsync('UPDATE customers SET deposit = deposit + ? WHERE id = ?', [amt, customerId]);
  } else if (type === 'debt') {
    await database.runAsync('UPDATE customers SET owed = owed + ? WHERE id = ?', [amt, customerId]);
  } else if (type === 'payment') {
    await database.runAsync('UPDATE customers SET owed = MAX(0, owed - ?) WHERE id = ?', [amt, customerId]);
  }

  await addCustomerHistory(
    customerId,
    today,
    description || (type === 'deposit' ? 'Deposit added' : type === 'debt' ? 'Hire purchase balance' : 'Payment received'),
    amt,
    type,
    type === 'debt' ? dueDate : null
  );

  // Logged as an "account entry" order so it shows up in revenue/payment-type
  // reporting, but is_manual_entry = 1 keeps it OUT of the category pie chart
  // (it's not tied to a real product) and out of the daily sale sequence.
  if (type === 'debt') {
    const now = new Date();
    const orderCode = await nextOrderCode(database, now);
    const createdAt = now.toISOString();
    const result = await database.runAsync(
      'INSERT INTO orders (order_code, created_at, total, payment_type, customer_id, is_manual_entry) VALUES (?, ?, ?, ?, ?, 1)',
      [orderCode, createdAt, amt, 'debt', customerId]
    );
    await database.runAsync(
      'INSERT INTO order_items (order_id, product_id, product_name, category, price, qty) VALUES (?, ?, ?, ?, ?, ?)',
      [result.lastInsertRowId, null, description || 'Hire purchase entry', 'Account Entry', amt, 1]
    );
  }
}

// ---------- Categories ----------
export async function getCategories() {
  const database = await getDb();
  const rows = await database.getAllAsync('SELECT * FROM categories ORDER BY name ASC');
  return rows.map((r) => r.name);
}

export async function addCategory(name) {
  const database = await getDb();
  const trimmed = (name || '').trim();
  if (!trimmed) return;
  await database.runAsync('INSERT OR IGNORE INTO categories (name) VALUES (?)', [trimmed]);
}

export async function deleteCategory(name) {
  const database = await getDb();
  await database.runAsync('DELETE FROM categories WHERE name = ?', [name]);
}

// ---------- Stock history ----------
export async function addStock(productId, qty, note = 'Stock added') {
  const database = await getDb();
  await adjustStock(productId, qty);
  const product = await database.getFirstAsync('SELECT stock FROM products WHERE id = ?', [productId]);
  const today = new Date().toLocaleString('en-KE');
  await database.runAsync(
    'INSERT INTO stock_history (product_id, date, change_qty, resulting_stock, note) VALUES (?, ?, ?, ?, ?)',
    [productId, today, qty, product.stock, note]
  );
  return product.stock;
}

export async function getStockHistory(productId) {
  const database = await getDb();
  return database.getAllAsync('SELECT * FROM stock_history WHERE product_id = ? ORDER BY id DESC', [productId]);
}

// ---------- Settings (theme etc.) ----------

export async function getSetting(key) {
  const database = await getDb();
  const row = await database.getFirstAsync('SELECT value FROM settings WHERE key = ?', [key]);
  return row ? row.value : null;
}

export async function setSetting(key, value) {
  const database = await getDb();
  await database.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, String(value)]
  );
}

// ---------- Profiles ----------
// Device-local people. No backend/sync involvement yet — this just makes it
// possible to say "this sale belongs to Brian" on a single device. The
// host/join session layer and per-profile QR come next, once this is solid.

async function nextProfileColor(database) {
  // Colors come from the ACTIVE theme's palette (set via Settings → Themes),
  // so new profiles match the look the user currently sees. Existing
  // profiles keep the color that was stored when they were created.
  const palette = getActiveTheme().charts.profile;
  const existing = await database.getAllAsync('SELECT color_hex FROM profiles');
  const used = new Set(existing.map((r) => r.color_hex));
  const free = palette.find((c) => !used.has(c));
  return free || palette[existing.length % palette.length];
}

export async function getProfiles() {
  const database = await getDb();
  return database.getAllAsync('SELECT * FROM profiles ORDER BY created_at ASC');
}

export async function getProfileById(profileId) {
  const database = await getDb();
  return database.getFirstAsync('SELECT * FROM profiles WHERE id = ?', [profileId]);
}

export async function addProfile({ name, photo_uri = null, role = 'cashier' }) {
  const database = await getDb();
  const color = await nextProfileColor(database);
  const createdAt = new Date().toISOString();
  const result = await database.runAsync(
    'INSERT INTO profiles (name, photo_uri, color_hex, role, created_at) VALUES (?, ?, ?, ?, ?)',
    [name, photo_uri, color, role, createdAt]
  );
  return result.lastInsertRowId;
}

export async function updateProfile(profileId, { name, photo_uri }) {
  const database = await getDb();
  await database.runAsync('UPDATE profiles SET name = ?, photo_uri = ? WHERE id = ?', [name, photo_uri, profileId]);
}

export async function deleteProfile(profileId) {
  const database = await getDb();
  await database.runAsync('DELETE FROM profiles WHERE id = ?', [profileId]);
}
export async function saveProductLabel({ id, name, code, category, price, code_type }) {
  const db = await getDb();
  await db.runAsync('INSERT OR IGNORE INTO categories (name) VALUES (?)', [category]);
  if (id) {
    await db.runAsync('UPDATE products SET price = ?, code_type = ? WHERE id = ?', [price, code_type, id]);
  } else {
    await db.runAsync('INSERT INTO products (name, code, category, price, stock, code_type) VALUES (?, ?, ?, ?, 0, ?)', [name, code, category, price, code_type]);
  }
}
