import { useProgress } from '@react-three/drei';
import { Box, CircularProgress, Stack, Typography } from '@mui/material';
import { AnimatePresence, motion } from 'motion/react';
import { useScene } from '../../contexts/SceneContext';

export function LoadingScreen() {
    const { active, progress } = useProgress();
    const { isSceneReady } = useScene();
    const showLoader = active || !isSceneReady;

    return (
        <AnimatePresence>
            {showLoader && (
                <Box
                    component={motion.div}
                    key="christmas-loader"
                    initial={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.65, ease: 'easeInOut' }}
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 1300,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'radial-gradient(circle at 50% 35%, #1c1917 0%, #090d16 100%)',
                        color: '#fef3c7',
                        px: 3
                    }}
                >
                    <Box
                        component={motion.div}
                        initial={{ scale: 0.94, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5 }}
                        sx={{ textAlign: 'center', maxWidth: 340 }}
                    >
                        <Stack spacing={2.5} sx={{ alignItems: 'center' }}>
                            <Box
                                component={motion.img}
                                src="/images/christmas-tree.png"
                                alt="Christmas Tree"
                                animate={{ y: [0, -6, 0] }}
                                transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                                sx={{ width: 76, height: 76, objectFit: 'contain' }}
                            />

                            <Typography
                                variant="h5"
                                sx={{
                                    fontFamily: '"Playfair Display", Georgia, serif',
                                    fontWeight: 600,
                                    letterSpacing: 0.5,
                                    color: '#fde68a'
                                }}
                            >
                                Christmas Cabin 2026
                            </Typography>

                            <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                                <CircularProgress
                                    variant={progress > 0 ? 'determinate' : 'indeterminate'}
                                    value={Math.min(100, Math.round(progress))}
                                    size={54}
                                    thickness={3.5}
                                    sx={{ color: '#f59e0b' }}
                                />
                                <Box
                                    sx={{
                                        position: 'absolute',
                                        inset: 0,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}
                                >
                                    <Typography variant="caption" sx={{ color: '#fef3c7', fontWeight: 600 }}>
                                        {Math.round(progress)}%
                                    </Typography>
                                </Box>
                            </Box>

                            <Typography variant="body2" sx={{ color: 'rgba(254, 243, 199, 0.72)' }}>
                                Warming the fireplace & compiling TSL shaders...
                            </Typography>
                        </Stack>
                    </Box>
                </Box>
            )}
        </AnimatePresence>
    );
}
