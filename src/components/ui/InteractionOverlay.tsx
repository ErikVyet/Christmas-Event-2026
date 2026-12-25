import { Alert, Box, Button, Chip, Stack } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import SensorsIcon from '@mui/icons-material/Sensors';
import VibrationIcon from '@mui/icons-material/Vibration';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useScene } from '../../contexts/SceneContext';
import { useShakeDetection } from '../../hooks/useShakeDetection';
import { checkNativeVRSupport } from '../../utils/xrStore';

export function InteractionOverlay() {
    const {
        gifts,
        activeFocus,
        cardOpened,
        musicBoxPlaying,
        toggleMusicBox,
        finishInspection,
        triggerShake,
        isInVR,
        requestEnterVR,
        vrError,
        clearVRError
    } = useScene();

    const [hasNativeVR, setHasNativeVR] = useState(false);

    useEffect(() => {
        void checkNativeVRSupport().then(setHasNativeVR);
    }, []);

    const { needsMotionPermission, requestMotionPermission } = useShakeDetection({
        enabled: activeFocus === 'snowglobe',
        onShake: triggerShake
    });

    const unopenedCount = Object.values(gifts).filter((s) => s === 'closed').length;
    const onTableCount = Object.values(gifts).filter((s) => s === 'onTable').length;

    let hintText = 'Drag to look around — tap a gift under the tree to open it';
    if (activeFocus === 'card') {
        hintText = cardOpened
            ? 'Drag to rotate the greeting note — press Continue to place it on the table'
            : 'Tap the card to open it, or drag to rotate';
    } else if (activeFocus === 'snowglobe') {
        hintText = 'Drag left/right to rotate — swipe up/down or shake device to swirl snow';
    } else if (activeFocus === 'musicbox') {
        hintText = musicBoxPlaying
            ? 'Drag to rotate — tap the music box to pause the melody'
            : 'Drag to rotate — tap the music box to wind & play';
    } else if (unopenedCount === 0 && onTableCount > 0) {
        hintText = 'All gifts unwrapped! Tap any keepsake on the table to inspect again';
    } else if (onTableCount > 0) {
        hintText = `${unopenedCount} gift${unopenedCount > 1 ? 's' : ''} left under the tree — or tap keepsakes on the table`;
    }

    return (
        <>
            {/* Enter VR Floating Action Button (bottom-left when in 2D mode and not inspecting) */}
            <AnimatePresence>
                {!activeFocus && !isInVR && (
                    <Box
                        component={motion.div}
                        key="enter-vr-btn"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 14 }}
                        transition={{ duration: 0.3 }}
                        sx={{
                            position: 'fixed',
                            bottom: { xs: 18, sm: 24 },
                            left: { xs: 14, sm: 24 },
                            zIndex: 1100,
                            maxWidth: { xs: 'calc(100vw - 28px)', sm: 420 }
                        }}
                    >
                        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                            {vrError && (
                                <Alert
                                    severity="warning"
                                    onClose={clearVRError}
                                    sx={{
                                        bgcolor: 'rgba(15, 23, 42, 0.92)',
                                        color: '#fef3c7',
                                        border: '1px solid rgba(251, 191, 36, 0.45)',
                                        borderRadius: 2,
                                        py: 0.25,
                                        fontSize: 12
                                    }}
                                >
                                    {vrError}
                                </Alert>
                            )}
                            <Button
                                component={motion.button}
                                whileHover={{ scale: 1.04 }}
                                whileTap={{ scale: 0.95 }}
                                variant="contained"
                                size="small"
                                startIcon={<ViewInArIcon />}
                                onClick={requestEnterVR}
                                sx={{
                                    backdropFilter: 'blur(12px)',
                                    bgcolor: 'rgba(15, 23, 42, 0.82)',
                                    border: '1px solid rgba(253, 230, 138, 0.38)',
                                    color: '#fde68a',
                                    fontWeight: 700,
                                    letterSpacing: 0.3,
                                    textTransform: 'none',
                                    borderRadius: 99,
                                    px: 2.2,
                                    py: 0.9,
                                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
                                    '&:hover': {
                                        bgcolor: 'rgba(30, 41, 59, 0.92)',
                                        borderColor: '#fbbf24'
                                    }
                                }}
                            >
                                {hasNativeVR ? 'Enter VR' : 'Enter VR (Emulator)'}
                            </Button>
                        </Stack>
                    </Box>
                )}
            </AnimatePresence>

            {/* Top-left subtle contextual prompt */}
            <Box
                component={motion.div}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                sx={{
                    position: 'fixed',
                    top: { xs: 68, sm: 16 },
                    left: { xs: 12, sm: 16 },
                    zIndex: 1050,
                    maxWidth: { xs: 'calc(100vw - 24px)', sm: 420 },
                    pointerEvents: 'none'
                }}
            >
                <Chip
                    icon={<AutoAwesomeIcon sx={{ color: '#fde68a !important', fontSize: 16 }} />}
                    label={hintText}
                    sx={{
                        backdropFilter: 'blur(12px)',
                        bgcolor: 'rgba(15, 20, 32, 0.72)',
                        border: '1px solid rgba(253, 230, 138, 0.24)',
                        color: '#fef3c7',
                        fontSize: { xs: 11.5, sm: 12.5 },
                        height: 'auto',
                        py: 0.75,
                        px: 0.5,
                        '& .MuiChip-label': {
                            whiteSpace: 'normal',
                            lineHeight: 1.35
                        }
                    }}
                />
            </Box>

            {/* Bottom-left quick actions during Snow Globe / Music Box inspection */}
            <AnimatePresence>
                {activeFocus === 'snowglobe' && (
                    <Stack
                        component={motion.div}
                        key="snowglobe-actions"
                        direction="row"
                        spacing={1}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 16 }}
                        transition={{ duration: 0.3 }}
                        sx={{
                            position: 'fixed',
                            bottom: { xs: 18, sm: 24 },
                            left: { xs: 14, sm: 24 },
                            zIndex: 1100
                        }}
                    >
                        <Button
                            component={motion.button}
                            whileTap={{ scale: 0.94 }}
                            variant="contained"
                            size="small"
                            startIcon={<VibrationIcon />}
                            onClick={() => triggerShake(1.25)}
                            sx={{
                                bgcolor: 'rgba(59, 130, 246, 0.85)',
                                backdropFilter: 'blur(10px)',
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: 99,
                                px: 2
                            }}
                        >
                            Shake Globe
                        </Button>

                        {needsMotionPermission && (
                            <Button
                                component={motion.button}
                                whileTap={{ scale: 0.94 }}
                                variant="outlined"
                                size="small"
                                startIcon={<SensorsIcon />}
                                onClick={() => void requestMotionPermission()}
                                sx={{
                                    color: '#e0f2fe',
                                    borderColor: 'rgba(186, 230, 253, 0.5)',
                                    bgcolor: 'rgba(15, 23, 42, 0.65)',
                                    textTransform: 'none',
                                    borderRadius: 99
                                }}
                            >
                                Enable Motion
                            </Button>
                        )}
                    </Stack>
                )}

                {activeFocus === 'musicbox' && (
                    <Box
                        component={motion.div}
                        key="musicbox-action"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 16 }}
                        transition={{ duration: 0.3 }}
                        sx={{
                            position: 'fixed',
                            bottom: { xs: 18, sm: 24 },
                            left: { xs: 14, sm: 24 },
                            zIndex: 1100
                        }}
                    >
                        <Button
                            component={motion.button}
                            whileTap={{ scale: 0.94 }}
                            variant="contained"
                            size="small"
                            startIcon={<MusicNoteIcon />}
                            onClick={toggleMusicBox}
                            sx={{
                                bgcolor: 'rgba(217, 119, 6, 0.88)',
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: 99,
                                px: 2
                            }}
                        >
                            {musicBoxPlaying ? 'Pause Melody' : 'Play Melody'}
                        </Button>
                    </Box>
                )}
            </AnimatePresence>

            {/* Bottom-right "Continue" button (SRS requirement: place inspected gift onto elliptical table) */}
            <AnimatePresence>
                {activeFocus && (
                    <Box
                        component={motion.div}
                        key="continue-btn"
                        initial={{ opacity: 0, scale: 0.9, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 16 }}
                        transition={{ duration: 0.3 }}
                        sx={{
                            position: 'fixed',
                            bottom: { xs: 18, sm: 24 },
                            right: { xs: 14, sm: 24 },
                            zIndex: 1100
                        }}
                    >
                        <Button
                            component={motion.button}
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.95 }}
                            variant="contained"
                            endIcon={<ArrowForwardIcon />}
                            onClick={finishInspection}
                            sx={{
                                bgcolor: '#b91c1c',
                                color: '#fef3c7',
                                fontWeight: 700,
                                letterSpacing: 0.4,
                                textTransform: 'none',
                                borderRadius: 99,
                                px: 3,
                                py: 1,
                                boxShadow: '0 8px 24px rgba(185, 28, 28, 0.45)',
                                '&:hover': {
                                    bgcolor: '#991b1b'
                                }
                            }}
                        >
                            Continue
                        </Button>
                    </Box>
                )}
            </AnimatePresence>
        </>
    );
}
