// Procedural Web Audio API Engine: Fireplace crackle, Christmas Music Box, and subtle SFX

// "We Wish You a Merry Christmas" melody (MIDI note, duration in beats)
const CHRISTMAS_MELODY: Array<[number, number]> = [
    [62, 1], [67, 1], [67, 0.5], [69, 0.5], [67, 0.5], [66, 0.5],
    [64, 1], [64, 1], [64, 1],
    [69, 1], [69, 0.5], [71, 0.5], [69, 0.5], [67, 0.5],
    [66, 1], [62, 1], [62, 1],
    [71, 1], [71, 0.5], [72, 0.5], [71, 0.5], [69, 0.5],
    [67, 1], [64, 1], [62, 0.5], [62, 0.5],
    [64, 1], [69, 1], [66, 1], [67, 2]
];

function midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

class ChristmasAudioEngine {
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private fireGain: GainNode | null = null;
    private muted = true;
    private fireStarted = false;
    private musicTimer: number | null = null;
    private musicIndex = 0;
    private musicPlaying = false;

    private ensureContext(): AudioContext | null {
        if (typeof window === 'undefined') return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!AudioCtx) return null;
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.muted ? 0 : 0.7;
            this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume();
        }
        return this.ctx;
    }

    public setMuted(muted: boolean): void {
        this.muted = muted;
        const ctx = this.ensureContext();
        if (!ctx || !this.masterGain) return;
        const now = ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, now, 0.08);
        if (!muted && !this.fireStarted) {
            this.startFireplaceAmbience();
        }
    }

    public isMuted(): boolean {
        return this.muted;
    }

    private startFireplaceAmbience(): void {
        const ctx = this.ensureContext();
        if (!ctx || !this.masterGain || this.fireStarted) return;
        this.fireStarted = true;

        // Warm low-pass brownian-like rumble for fire
        const bufferSize = ctx.sampleRate * 3;
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            lastOut = (lastOut + 0.02 * white) / 1.02;
            // Occasional tiny crackle pop
            const crackle = Math.random() > 0.9985 ? (Math.random() * 2 - 1) * 0.55 : 0;
            data[i] = lastOut * 2.2 + crackle;
        }

        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer;
        source.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 620;

        this.fireGain = ctx.createGain();
        this.fireGain.gain.value = 0.22;

        source.connect(filter);
        filter.connect(this.fireGain);
        this.fireGain.connect(this.masterGain);
        source.start();
    }

    public playGiftChime(): void {
        if (this.muted) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.masterGain) return;
        const now = ctx.currentTime;
        const notes = [67, 71, 74, 79];
        notes.forEach((midi, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(midiToFreq(midi), now + idx * 0.07);
            gain.gain.setValueAtTime(0.0001, now + idx * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.07 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.75);
            osc.connect(gain);
            gain.connect(this.masterGain!);
            osc.start(now + idx * 0.07);
            osc.stop(now + idx * 0.07 + 0.8);
        });
    }

    public playPaperRustle(): void {
        if (this.muted) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.masterGain) return;
        const now = ctx.currentTime;
        const len = Math.floor(ctx.sampleRate * 0.28);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            const env = Math.sin((i / len) * Math.PI);
            ch[i] = (Math.random() * 2 - 1) * env * 0.22;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2400;
        bp.Q.value = 1.4;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.28, now);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
    }

    public playSnowGlobeSwirl(): void {
        if (this.muted) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.masterGain) return;
        const now = ctx.currentTime;
        const sparkleNotes = [84, 88, 91, 96];
        sparkleNotes.forEach((midi, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(midiToFreq(midi), now + i * 0.045);
            gain.gain.setValueAtTime(0.0001, now + i * 0.045);
            gain.gain.exponentialRampToValueAtTime(0.06, now + i * 0.045 + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.45);
            osc.connect(gain);
            gain.connect(this.masterGain!);
            osc.start(now + i * 0.045);
            osc.stop(now + i * 0.045 + 0.5);
        });
    }

    public playLampSwitch(): void {
        if (this.muted) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.masterGain) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1450, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.04);
    }

    public playCurtainSwish(): void {
        if (this.muted) return;
        const ctx = this.ensureContext();
        if (!ctx || !this.masterGain) return;
        const now = ctx.currentTime;
        const len = Math.floor(ctx.sampleRate * 0.42);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
            const env = Math.sin((i / len) * Math.PI);
            ch[i] = (Math.random() * 2 - 1) * env * 0.2;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900, now);
        bp.frequency.linearRampToValueAtTime(1600, now + 0.4);
        bp.Q.value = 0.9;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.24, now);
        src.connect(bp);
        bp.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
    }

    public setMusicBoxPlaying(playing: boolean): void {
        this.musicPlaying = playing;
        if (!playing) {
            if (this.musicTimer !== null) {
                window.clearTimeout(this.musicTimer);
                this.musicTimer = null;
            }
            return;
        }
        if (this.musicTimer !== null) return;
        this.scheduleNextMusicNote();
    }

    private scheduleNextMusicNote(): void {
        if (!this.musicPlaying) return;
        const [midi, beats] = CHRISTMAS_MELODY[this.musicIndex % CHRISTMAS_MELODY.length];
        this.musicIndex = (this.musicIndex + 1) % CHRISTMAS_MELODY.length;

        if (!this.muted) {
            const ctx = this.ensureContext();
            if (ctx && this.masterGain) {
                const now = ctx.currentTime;
                const freq = midiToFreq(midi + 12); // music box upper octave
                const osc = ctx.createOscillator();
                const overtone = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now);
                overtone.type = 'triangle';
                overtone.frequency.setValueAtTime(freq * 2, now);

                const overtoneGain = ctx.createGain();
                overtoneGain.gain.value = 0.18;

                gain.gain.setValueAtTime(0.0001, now);
                gain.gain.exponentialRampToValueAtTime(0.14, now + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

                osc.connect(gain);
                overtone.connect(overtoneGain);
                overtoneGain.connect(gain);
                gain.connect(this.masterGain);

                osc.start(now);
                overtone.start(now);
                osc.stop(now + 0.95);
                overtone.stop(now + 0.95);
            }
        }

        const ms = beats * 420;
        this.musicTimer = window.setTimeout(() => {
            this.musicTimer = null;
            this.scheduleNextMusicNote();
        }, ms);
    }
}

export const audioEngine = new ChristmasAudioEngine();
