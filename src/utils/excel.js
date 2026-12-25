import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Alert } from 'react-native';

// --- EXPORT FUNCTIONS ---

export async function exportStockToExcel(stockData, period) {
  try {
    const ws = XLSX.utils.json_to_sheet(stockData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stock');
    const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
    const path = `${FileSystem.cacheDirectory}stock_export_${Date.now()}.xlsx`;
    await FileSystem.writeAsStringAsync(path, wbout, { encoding: FileSystem.EncodingType.Base64 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(path, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: `Stock Export (${period})`,
        UTI: 'org.openxmlformats.spreadsheetml.sheet'
      });
    } else {
      Alert.alert('Exported', 'File saved to app cache.');
    }
  } catch (error) {
    Alert.alert('Export Failed', error.message);
  }
}

export async function exportSalesToExcel(salesData, period) {
  try {
    const ws = XLSX.utils.json_to_sheet(salesData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sales');
    const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
    const path = `${FileSystem.cacheDirectory}sales_export_${Date.now()}.xlsx`;
    await FileSystem.writeAsStringAsync(path, wbout, { encoding: FileSystem.EncodingType.Base64 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(path, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: `Sales Export (${period})`,
        UTI: 'org.openxmlformats.spreadsheetml.sheet'
      });
    } else {
      Alert.alert('Exported', 'File saved to app cache.');
    }
  } catch (error) {
    Alert.alert('Export Failed', error.message);
  }
}

// --- IMPORT HELPER FUNCTIONS ---

function normalizeKey(key) {
  return String(key).toLowerCase().replace(/[^a-z0-9]/g, '');
}

const FIELD_ALIASES = {
  name: ['name', 'productname', 'item', 'itemname'],
  code: ['code', 'barcode', 'sku', 'productcode', 'itemcode'],
  category: ['category', 'cat', 'productcategory'],
  price: ['price', 'priceksh', 'priceksh', 'unitprice', 'sellingprice', 'priceper', 'ksh', 'priceinksh'],
  stock: ['stock', 'quantity', 'qty', 'currentstock', 'stockqty', 'stockquantity'],
  lowStockThreshold: ['lowstockalert', 'lowstockthreshold', 'lowstock', 'reorderlevel', 'reorderpoint', 'minstock'],
};

function readRow(row) {
  const normalizedToOriginal = {};
  for (const key of Object.keys(row)) {
    normalizedToOriginal[normalizeKey(key)] = key;
  }

  function get(field) {
    for (const alias of FIELD_ALIASES[field]) {
      const originalKey = normalizedToOriginal[alias];
      if (originalKey !== undefined && row[originalKey] !== '' && row[originalKey] != null) {
        return row[originalKey];
      }
    }
    return undefined;
  }

  return {
    name: get('name'),
    code: get('code'),
    category: get('category'),
    price: get('price'),
    stock: get('stock'),
    lowStockThreshold: get('lowStockThreshold'),
  };
}

// --- MAIN IMPORT FUNCTION (FIXED FOR ANDROID) ---

export async function importStockFromExcel(uri) {
  let tempPath = null;
  
  try {
    // Step 1: Copy file to a guaranteed readable cache location to bypass Android restrictions
    tempPath = `${FileSystem.cacheDirectory}temp_import_${Date.now()}.xlsx`;
    await FileSystem.copyAsync({ from: uri, to: tempPath });

    // Step 2: Read from the copied file
    const fileContent = await FileSystem.readAsStringAsync(tempPath, { 
      encoding: FileSystem.EncodingType.Base64 
    });

    // Step 3: Parse Excel
    const wb = XLSX.read(fileContent, { type: 'base64' });
    const wsName = wb.SheetNames[0];
    const ws = wb.Sheets[wsName];
    const data = XLSX.utils.sheet_to_json(ws);

    return data.map((rawRow) => {
      const row = readRow(rawRow);
      return {
        name: row.name,
        code: row.code !== undefined ? String(row.code) : String(Math.floor(Math.random() * 1000000)),
        category: row.category || 'Uncategorized',
        price: Number(row.price) || 0,
        stock: Number(row.stock) || 0,
        low_stock_threshold: row.lowStockThreshold !== undefined ? Number(row.lowStockThreshold) || 10 : 10,
      };
    }).filter((item) => item.name);
    
  } catch (error) {
    console.error('importStockFromExcel failed:', error);
    throw new Error(`Could not read Excel file: ${error.message || error}`);
  } finally {
    // Step 4: Clean up temp file
    if (tempPath) {
      try {
        await FileSystem.deleteAsync(tempPath, { idempotent: true });
      } catch (e) {
        // Ignore cleanup errors
      }
    }
  }
}

// --- DOCUMENT PICKER WRAPPER ---

export async function pickExcelFile() {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
      ],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    return result.assets[0].uri;
  } catch (error) {
    console.error('pickExcelFile failed:', error);
    throw error;
  }
}

export async function pickAndImportStock() {
  const uri = await pickExcelFile();
  if (!uri) return null;
  return await importStockFromExcel(uri);
}