// responsive.js
import { useWindowDimensions } from 'react-native';

export const useResponsiveBreakpoint = () => {
    const { width } = useWindowDimensions();

    // Apply your exact breakpoint logic
    if (width < 480) {
        return { name: 'Mobile Portrait', isMobile: true };
    }
    if (width < 768) {
        return { name: 'Mobile Landscape / Tablet Portrait', isMobile: true, isTablet: true };
    }
    if (width <= 1024) {
        return { name: 'Small Desktop / Tablet Landscape', isTablet: true, isDesktop: true };
    }
    if (width <= 1280) {
        return { name: 'Medium Desktop', isDesktop: true };
    }
    if (width <= 1920) {
        return { name: 'Large Desktop', isDesktop: true };
    }
    return { name: 'Extra Large Desktop', isDesktop: true, isLarge: true };
};