import { Box, CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { CabinScene } from './components/scene/CabinScene';
import { ControlPanel } from './components/ui/ControlPanel';
import { InteractionOverlay } from './components/ui/InteractionOverlay';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { SceneProvider } from './contexts/SceneContext';

const christmasTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: { main: '#f59e0b' },
        secondary: { main: '#b91c1c' },
        background: { default: '#080d18', paper: '#0f1420' }
    },
    typography: {
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
    }
});

export default function App() {
    return (
        <ThemeProvider theme={christmasTheme}>
            <CssBaseline />
            <SceneProvider>
                <Box
                    sx={{
                        position: 'relative',
                        width: '100vw',
                        height: '100dvh',
                        overflow: 'hidden',
                        bgcolor: '#080d18'
                    }}
                >
                    <CabinScene />
                    <ControlPanel />
                    <InteractionOverlay />
                    <LoadingScreen />
                </Box>
            </SceneProvider>
        </ThemeProvider>
    );
}
