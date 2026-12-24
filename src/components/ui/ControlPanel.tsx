import { useState } from 'react';
import {
    Box,
    Button,
    Chip,
    Collapse,
    Divider,
    IconButton,
    Paper,
    Slider,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography
} from '@mui/material';
import AcUnitIcon from '@mui/icons-material/AcUnit';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import TuneIcon from '@mui/icons-material/Tune';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import WbTwilightIcon from '@mui/icons-material/WbTwilight';
import WeatherSnowyIcon from '@mui/icons-material/CloudySnowing';
import { motion } from 'motion/react';
import {
    MAX_SNOWFLAKE_COUNT,
    MIN_SNOWFLAKE_COUNT,
    QUALITY_CONFIGS,
    TIME_PRESETS
} from '../../constants/scene.constants';
import { useScene } from '../../contexts/SceneContext';
import type { QualityLevel } from '../../interfaces/scene.interface';
import { formatHour } from '../../utils/timeLighting';

export function ControlPanel() {
    const [open, setOpen] = useState(false);
    const {
        timeOfDay,
        setTimeOfDay,
        quality,
        setQuality,
        greetingText,
        setGreetingText,
        snowflakeCount,
        setSnowflakeCount,
        outdoorSnowIntensity,
        setOutdoorSnowIntensity,
        isMuted,
        toggleMute,
        stats
    } = useScene();

    const maxAllowedSnow = QUALITY_CONFIGS[quality].maxSnowflakes;

    return (
        <Box
            component={motion.div}
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.2 }}
            sx={{
                position: 'fixed',
                top: { xs: 12, sm: 16 },
                right: { xs: 12, sm: 16 },
                zIndex: 1100,
                width: { xs: 'calc(100vw - 24px)', sm: 332 },
                maxWidth: 348,
                pointerEvents: 'auto'
            }}
        >
            <Paper
                component={motion.div}
                elevation={8}
                sx={{
                    backdropFilter: 'blur(14px)',
                    backgroundColor: 'rgba(15, 20, 32, 0.78)',
                    border: '1px solid rgba(253, 230, 138, 0.22)',
                    borderRadius: 3,
                    color: '#f8fafc',
                    overflow: 'hidden'
                }}
            >
                {/* Header Bar (always visible) */}
                <Stack
                    direction="row"
                    sx={{ px: 1.5, py: 1, alignItems: 'center', justifyContent: 'space-between' }}
                >
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <TuneIcon sx={{ fontSize: 18, color: '#fbbf24' }} />
                        <Typography variant="subtitle2" sx={{ fontWeight: 600, letterSpacing: 0.3 }}>
                            Scene Controls
                        </Typography>
                        <Chip
                            label={`${stats.fps} FPS`}
                            size="small"
                            sx={{
                                height: 20,
                                fontSize: 11,
                                fontWeight: 600,
                                bgcolor: 'rgba(251, 191, 36, 0.16)',
                                color: '#fde68a'
                            }}
                        />
                    </Stack>

                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        <IconButton
                            size="small"
                            onClick={toggleMute}
                            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                            sx={{ color: isMuted ? 'rgba(248,250,252,0.55)' : '#fde68a' }}
                        >
                            {isMuted ? <VolumeOffIcon fontSize="small" /> : <VolumeUpIcon fontSize="small" />}
                        </IconButton>

                        <IconButton
                            size="small"
                            onClick={() => setOpen((prev) => !prev)}
                            aria-label={open ? 'Collapse controls' : 'Expand controls'}
                            sx={{ color: '#f8fafc' }}
                        >
                            {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                        </IconButton>
                    </Stack>
                </Stack>

                {/* Collapsible Controls Body (MUI Collapse as required by SRS) */}
                <Collapse in={open} timeout="auto" unmountOnExit={false}>
                    <Divider sx={{ borderColor: 'rgba(255,255,255,0.1)' }} />
                    <Stack
                        spacing={2}
                        sx={{
                            p: 2,
                            maxHeight: '72vh',
                            overflowY: 'auto',
                            scrollbarWidth: 'thin',
                            scrollbarColor: 'rgba(253, 230, 138, 0.34) transparent',
                            '&::-webkit-scrollbar': { width: 5 },
                            '&::-webkit-scrollbar-track': { background: 'transparent' },
                            '&::-webkit-scrollbar-thumb': {
                                backgroundColor: 'rgba(253, 230, 138, 0.34)',
                                borderRadius: 99
                            },
                            '&::-webkit-scrollbar-thumb:hover': {
                                backgroundColor: 'rgba(253, 230, 138, 0.56)'
                            }
                        }}
                    >
                        {/* Time of Day (00:00 - 24:00) */}
                        <Stack spacing={0.75}>
                            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                                    <WbTwilightIcon sx={{ fontSize: 16, color: '#fbbf24' }} />
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#e2e8f0' }}>
                                        Time of Day
                                    </Typography>
                                </Stack>
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#fde68a' }}>
                                    {formatHour(timeOfDay)}
                                </Typography>
                            </Stack>

                            <Slider
                                value={timeOfDay}
                                min={0}
                                max={24}
                                step={0.1}
                                onChange={(_, val) => setTimeOfDay(val as number)}
                                size="small"
                                sx={{ color: '#f59e0b' }}
                            />

                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                                {TIME_PRESETS.map((preset) => {
                                    const active = Math.abs(timeOfDay - preset.hour) < 0.35;
                                    return (
                                        <Button
                                            key={preset.id}
                                            size="small"
                                            variant={active ? 'contained' : 'outlined'}
                                            onClick={() => setTimeOfDay(preset.hour)}
                                            sx={{
                                                flex: '1 1 42%',
                                                fontSize: 11,
                                                py: 0.35,
                                                textTransform: 'none',
                                                borderColor: 'rgba(253, 230, 138, 0.3)',
                                                color: active ? '#1c1917' : '#e2e8f0',
                                                bgcolor: active ? '#fbbf24' : 'transparent',
                                                '&:hover': {
                                                    bgcolor: active ? '#f59e0b' : 'rgba(251, 191, 36, 0.14)',
                                                    borderColor: '#fbbf24'
                                                }
                                            }}
                                        >
                                            {preset.label}
                                        </Button>
                                    );
                                })}
                            </Stack>
                        </Stack>

                        <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />

                        {/* Real-time Performance Telemetry */}
                        <Stack spacing={0.75}>
                            <Typography variant="caption" sx={{ fontWeight: 600, color: '#e2e8f0' }}>
                                Scene Metrics ({stats.rendererBackend})
                            </Typography>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                                <Chip
                                    size="small"
                                    label={`FPS: ${stats.fps}`}
                                    sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: '#f8fafc', fontSize: 11 }}
                                />
                                <Chip
                                    size="small"
                                    label={`Polys: ${stats.triangles.toLocaleString()}`}
                                    sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: '#f8fafc', fontSize: 11 }}
                                />
                                <Chip
                                    size="small"
                                    label={`Calls: ${stats.drawCalls}`}
                                    sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: '#f8fafc', fontSize: 11 }}
                                />
                            </Stack>
                        </Stack>

                        <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />

                        {/* Quality Preset */}
                        <Stack spacing={0.75}>
                            <Typography variant="caption" sx={{ fontWeight: 600, color: '#e2e8f0' }}>
                                Graphics Quality
                            </Typography>
                            <ToggleButtonGroup
                                value={quality}
                                exclusive
                                fullWidth
                                size="small"
                                onChange={(_, val: QualityLevel | null) => {
                                    if (val) setQuality(val);
                                }}
                                sx={{
                                    '& .MuiToggleButton-root': {
                                        color: '#cbd5e1',
                                        borderColor: 'rgba(255,255,255,0.16)',
                                        textTransform: 'capitalize',
                                        fontSize: 12,
                                        py: 0.4,
                                        '&.Mui-selected': {
                                            bgcolor: 'rgba(251, 191, 36, 0.22)',
                                            color: '#fde68a'
                                        }
                                    }
                                }}
                            >
                                <ToggleButton value="low">Low</ToggleButton>
                                <ToggleButton value="medium">Medium</ToggleButton>
                                <ToggleButton value="high">High</ToggleButton>
                            </ToggleButtonGroup>
                        </Stack>

                        {/* Outdoor Cabin Snowfall Intensity */}
                        <Stack spacing={0.5}>
                            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                                <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center' }}>
                                    <WeatherSnowyIcon sx={{ fontSize: 15, color: '#bae6fd' }} />
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#e2e8f0' }}>
                                        Outdoor Snowfall
                                    </Typography>
                                </Stack>
                                <Typography variant="caption" sx={{ color: '#bae6fd', fontWeight: 600 }}>
                                    {outdoorSnowIntensity === 0 ? 'Off' : `${outdoorSnowIntensity}%`}
                                </Typography>
                            </Stack>
                            <Slider
                                value={outdoorSnowIntensity}
                                min={0}
                                max={100}
                                step={5}
                                onChange={(_, val) => setOutdoorSnowIntensity(val as number)}
                                size="small"
                                sx={{ color: '#93c5fd' }}
                            />
                        </Stack>

                        {/* Snow Globe Snowflake Count */}
                        <Stack spacing={0.5}>
                            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                                <Stack direction="row" spacing={0.6} sx={{ alignItems: 'center' }}>
                                    <AcUnitIcon sx={{ fontSize: 15, color: '#93c5fd' }} />
                                    <Typography variant="caption" sx={{ fontWeight: 600, color: '#e2e8f0' }}>
                                        Globe Snowflakes
                                    </Typography>
                                </Stack>
                                <Typography variant="caption" sx={{ color: '#bae6fd', fontWeight: 600 }}>
                                    {Math.min(snowflakeCount, maxAllowedSnow)}
                                </Typography>
                            </Stack>
                            <Slider
                                value={Math.min(snowflakeCount, maxAllowedSnow)}
                                min={MIN_SNOWFLAKE_COUNT}
                                max={Math.min(MAX_SNOWFLAKE_COUNT, maxAllowedSnow)}
                                step={20}
                                onChange={(_, val) => setSnowflakeCount(val as number)}
                                size="small"
                                sx={{ color: '#60a5fa' }}
                            />
                        </Stack>

                        {/* Customizable Greeting Note Text */}
                        <Stack spacing={0.5}>
                            <Typography variant="caption" sx={{ fontWeight: 600, color: '#e2e8f0' }}>
                                Greeting Note Message
                            </Typography>
                            <TextField
                                multiline
                                minRows={2}
                                maxRows={4}
                                size="small"
                                value={greetingText}
                                onChange={(e) => setGreetingText(e.target.value)}
                                placeholder="Write your Christmas wish..."
                                sx={{
                                    '& .MuiOutlinedInput-root': {
                                        color: '#f8fafc',
                                        fontSize: 12,
                                        bgcolor: 'rgba(255,255,255,0.06)',
                                        '& fieldset': { borderColor: 'rgba(255,255,255,0.18)' },
                                        '&:hover fieldset': { borderColor: '#fbbf24' }
                                    }
                                }}
                            />
                        </Stack>
                    </Stack>
                </Collapse>
            </Paper>
        </Box>
    );
}
