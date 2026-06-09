// Analog Communication Lab Experiments Data
const experimentsData = {
  am: {
    id: "am",
    title: "Amplitude Modulation (AM - DSB-FC)",
    aim: "To study the mathematical modeling, waveform characteristics, spectrum, and envelope detection of Amplitude Modulation (Double Sideband Full Carrier).",
    theory: `
      <p>Amplitude Modulation (AM) is a process in which the amplitude of the carrier signal is varied in linear proportion with the instantaneous amplitude of the message (modulating) signal.</p>
      <p>The mathematical expression for a standard AM wave is given by:</p>
      <div class="formula">s(t) = A_c [1 + m &middot; cos(2&pi; f_m t)] &middot; cos(2&pi; f_c t)</div>
      <p>Where:</p>
      <ul>
        <li><strong>A_c</strong> is the carrier amplitude.</li>
        <li><strong>f_c</strong> is the carrier frequency.</li>
        <li><strong>f_m</strong> is the message frequency.</li>
        <li><strong>m = A_m / A_c</strong> is the modulation index (depth of modulation).</li>
      </ul>
      <p><strong>Modulation Index (m):</strong></p>
      <ul>
        <li><strong>Under-modulation (m < 1):</strong> The envelope of the modulated wave never crosses the zero axis. Demodulation is simple using an envelope detector.</li>
        <li><strong>Critical modulation (m = 1):</strong> The envelope touches the zero axis. Modulation is at 100% efficiency.</li>
        <li><strong>Over-modulation (m > 1):</strong> The envelope crosses the zero axis, leading to phase reversals and envelope distortion (diagonal clipping/phase reversal distortion). Envelope detectors cannot recover the message signal properly.</li>
      </ul>
      <p><strong>Demodulation (Envelope Detector):</strong> Consists of a half-wave rectifier diode followed by a low-pass RC filter. The capacitor charges rapidly to the peak of the input voltage and discharges slowly through the resistor R. The time constant <strong>&tau; = RC</strong> must be chosen carefully to satisfy: <strong>1/f_c &ll; RC &ll; 1/f_m</strong>. If RC is too small, there will be excessive ripple. If RC is too large, the output cannot track the fast-declining envelope, causing <em>diagonal clipping</em>.</p>
    `,
    procedure: [
      "Select 'Experiment 1: Amplitude Modulation (AM - DSB-FC)' from the sidebar.",
      "Observe the default waveforms on the Oscilloscope: Message Signal, Carrier Signal, Modulated Signal, and Demodulated Signal.",
      "Look at the Spectrum Analyzer to observe three major spectral lines: carrier at $f_c$, lower sideband (LSB) at $f_c - f_m$, and upper sideband (USB) at $f_c + f_m$.",
      "Vary the Message Amplitude ($A_m$) to change the modulation index ($m$). Keep $m < 1$ and verify that the demodulated wave is clean.",
      "Increase $A_m$ so that $m > 1$ (over-modulation). Observe the phase reversal in the modulated wave and the severe distortion in the envelope detector output.",
      "Adjust the Diode Detector Filter RC Time Constant. Observe the effect of a very small RC (excessive carrier ripple) and a very large RC (diagonal clipping).",
      "Click 'Record Observation' to log the parameters into the report table for different values of $m$."
    ],
    blocks: [
      { name: "Message Generator", desc: "Generates $m(t) = A_m \\cos(2\\pi f_m t)$", type: "source", tp: "TP1" },
      { name: "Carrier Generator", desc: "Generates $c(t) = A_c \\cos(2\\pi f_c t)$", type: "source", tp: "TP2" },
      { name: "AM Modulator", desc: "Multiplies and adds offset: $A_c(1 + m(t))c(t)$", type: "process", tp: "TP3" },
      { name: "Envelope Detector", desc: "Diode + RC Low-Pass Filter", type: "process", tp: "TP4" }
    ],
    defaults: {
      amMessageAmp: 2.0,
      amMessageFreq: 200, // Hz
      amCarrierAmp: 3.0,
      amCarrierFreq: 2500, // Hz
      amRcTime: 0.15, // scaled filter constant
    },
    quiz: [
      {
        question: "What happens to the demodulated output of an envelope detector when the AM signal is over-modulated (m > 1)?",
        options: [
          "The output amplitude increases without distortion.",
          "The output wave suffers from severe envelope distortion/phase reversal clipping.",
          "The output frequency doubles.",
          "Nothing, the envelope detector works perfectly for all values of m."
        ],
        correct: 1,
        explanation: "In over-modulation, the envelope of the modulated wave crosses the zero axis. The simple envelope detector, which tracks only the positive peaks, cannot track these phase reversals, resulting in severe distortion."
      },
      {
        question: "For proper envelope detection, what is the ideal range for the RC filter time constant relative to message frequency (f_m) and carrier frequency (f_c)?",
        options: [
          "RC must be equal to 1/f_c.",
          "RC must be much smaller than 1/f_c.",
          "1/f_c << RC << 1/f_m",
          "RC must be much larger than 1/f_m."
        ],
        correct: 2,
        explanation: "To allow the capacitor to filter out the high-frequency carrier but still follow the low-frequency envelope, the time constant RC must satisfy 1/f_c << RC << 1/f_m."
      },
      {
        question: "If a carrier of 100V is amplitude-modulated by a 40V sinusoidal signal, what is the modulation index?",
        options: [
          "0.4",
          "2.5",
          "0.2",
          "1.4"
        ],
        correct: 0,
        explanation: "The modulation index m is given by A_m / A_c = 40 / 100 = 0.4."
      }
    ]
  },

  dsbsc: {
    id: "dsbsc",
    title: "Double Sideband Suppressed Carrier (DSB-SC)",
    aim: "To analyze Double Sideband Suppressed Carrier modulation and the necessity of coherent detection, including the Quadrature Null Effect.",
    theory: `
      <p>Double Sideband Suppressed Carrier (DSB-SC) is an AM transmission scheme in which the carrier signal is suppressed (not transmitted), leaving only the two sidebands (USB and LSB). This increases transmission efficiency since the carrier contains no information but consumes 66.6% or more of total power in standard AM.</p>
      <p>The mathematical representation of a DSB-SC wave is:</p>
      <div class="formula">s(t) = m(t) &middot; c(t) = A_c A_m &middot; cos(2&pi; f_m t) &middot; cos(2&pi; f_c t)</div>
      <p>Using trigonometric identity, this expands to:</p>
      <div class="formula">s(t) = 0.5 &middot; A_c A_m &middot; [cos(2&pi; (f_c + f_m) t) + cos(2&pi; (f_c - f_m) t)]</div>
      <p>Notice the absence of the term <strong>A_c cos(2&pi; f_c t)</strong>. The spectrum contains only sidebands at <strong>f_c &plusmn; f_m</strong>.</p>
      <p><strong>Demodulation (Coherent/Synchronous Detection):</strong></p>
      <p>Since there is no carrier component, an envelope detector cannot demodulate DSB-SC. Demodulation requires multiplying the received signal with a locally generated carrier signal that is synchronous in frequency and phase with the original transmitter carrier:</p>
      <div class="formula">v_d(t) = s(t) &middot; cos(2&pi; f_c t + &phi;) = A_c A_m &middot; cos(2&pi; f_m t) &middot; cos(2&pi; f_c t) &middot; cos(2&pi; f_c t + &phi;)</div>
      <p>After filtering through a low-pass filter (LPF), the output is:</p>
      <div class="formula">y(t) = 0.5 &middot; A_c A_m &middot; cos(2&pi; f_m t) &middot; cos(&phi;)</div>
      <p>Where <strong>&phi;</strong> is the phase error between the transmitter and local receiver carrier.</p>
      <ul>
        <li>If <strong>&phi; = 0</strong> (in phase), the demodulated signal has maximum amplitude.</li>
        <li>If <strong>&phi; = 90&deg;</strong> (quadrature), the output is zero. This is called the <strong>Quadrature Null Effect (QNE)</strong>.</li>
      </ul>
    `,
    procedure: [
      "Select 'Experiment 2: Double Sideband Suppressed Carrier (DSB-SC)' from the sidebar.",
      "Observe that the modulated signal envelope passes through zero and exhibits a 180-degree phase shift at each zero-crossing of the message signal.",
      "Check the spectrum: observe that the carrier component at $f_c$ is completely missing, and only sidebands at $f_c \\pm f_m$ exist.",
      "In the demodulator section, change the Phase Offset slider ($\\phi$) from 0 to 90 degrees.",
      "Observe the amplitude of the recovered message decreasing, dropping to exactly zero at 90 degrees. This demonstrates the Quadrature Null Effect.",
      "Introduce a small frequency difference in the local oscillator (if available) and notice the beats/pulsing in the demodulated waveform."
    ],
    blocks: [
      { name: "Message Source", desc: "$m(t) = A_m \\cos(2\\pi f_m t)$", type: "source", tp: "TP1" },
      { name: "Carrier Source", desc: "$c(t) = A_c \\cos(2\\pi f_c t)$", type: "source", tp: "TP2" },
      { name: "Product Modulator (Multiplier)", desc: "Multiplies message and carrier", type: "process", tp: "TP3" },
      { name: "Coherent Multiplier", desc: "Multiplies $s(t)$ with local carrier $\\cos(2\\pi f_c t + \\phi)$", type: "process", tp: "TP4" },
      { name: "Low-Pass Filter (LPF)", desc: "Filters out $2f_c$ components, yields message", type: "process", tp: "TP5" }
    ],
    defaults: {
      dsbscMessageAmp: 2.0,
      dsbscMessageFreq: 200,
      dsbscCarrierAmp: 3.0,
      dsbscCarrierFreq: 2500,
      dsbscPhaseOffset: 0, // degrees
    },
    quiz: [
      {
        question: "Why cannot a standard diode envelope detector demodulate a DSB-SC signal?",
        options: [
          "The carrier amplitude is too high.",
          "The modulated envelope does not represent the message signal due to phase reversals at zero crossings.",
          "The frequency of DSB-SC is twice that of AM.",
          "DSB-SC signals can only travel through cables, not space."
        ],
        correct: 1,
        explanation: "Because there is no carrier in DSB-SC, the envelope of the signal is the absolute value |m(t)| rather than m(t) + offset. The envelope detector cannot distinguish positive and negative half-cycles of the message signal, resulting in highly distorted, rectified-looking output."
      },
      {
        question: "What is the Quadrature Null Effect in DSB-SC coherent demodulation?",
        options: [
          "The demodulated output is maximized when the local carrier is in-phase.",
          "The demodulated output becomes zero when the local carrier phase mismatch is 90 degrees.",
          "The signal spectrum doubles its bandwidth at 90 degrees.",
          "It is the suppression of the upper sideband."
        ],
        correct: 1,
        explanation: "The coherent demodulator output is proportional to cos(phi), where phi is the phase mismatch. Since cos(90 degrees) = 0, the output vanishes completely at a 90-degree phase difference."
      },
      {
        question: "What is the total transmission power savings in DSB-SC compared to standard AM with modulation index m = 1?",
        options: [
          "33.3%",
          "50%",
          "66.7%",
          "100%"
        ],
        correct: 2,
        explanation: "For m = 1, carrier power represents 2/3 (66.7%) of total AM power, and sideband power is 1/3 (33.3%). Suppressing the carrier saves 66.7% of the total transmission power."
      }
    ]
  },

  ssbsc: {
    id: "ssbsc",
    title: "Single Sideband Suppressed Carrier (SSB-SC)",
    aim: "To demonstrate the generation of Single Sideband Suppressed Carrier (SSB-SC) waves using the Phase-Shift method and show sideband suppression.",
    theory: `
      <p>Single Sideband Suppressed Carrier (SSB-SC) modulation takes power and bandwidth conservation a step further. While DSB-SC suppresses the carrier, it still transmits two identical sidebands, each carrying the same information. SSB-SC suppresses the carrier and <em>one of the sidebands</em> (either Upper Sideband or Lower Sideband), cutting the required bandwidth in half: <strong>BW = f_m</strong>.</p>
      <p>The mathematical expression for an SSB signal is:</p>
      <div class="formula">s(t) = A_c A_m &middot; cos(2&pi; f_m t) &middot; cos(2&pi; f_c t) &mp; A_c A_m &middot; sin(2&pi; f_m t) &middot; sin(2&pi; f_c t)</div>
      <p>Where:</p>
      <ul>
        <li>The minus sign (<strong>-</strong>) yields the <strong>Upper Sideband (USB)</strong>.</li>
        <li>The plus sign (<strong>+</strong>) yields the <strong>Lower Sideband (LSB)</strong>.</li>
      </ul>
      <p><strong>Phase Shift Method of Generation:</strong></p>
      <p>This method uses two product modulators and a 90-degree phase shifter. The message and carrier signals are split. One path of each is phase-shifted by 90&deg; (using a Hilbert transformer for wideband message signals). The outputs of the two product modulators are added or subtracted to generate SSB-SC. For a single tone, this corresponds to:</p>
      <ul>
        <li><strong>Path 1:</strong> cos(2&pi; f_m t) &middot; cos(2&pi; f_c t)</li>
        <li><strong>Path 2:</strong> sin(2&pi; f_m t) &middot; sin(2&pi; f_c t) (shifted message &times; shifted carrier)</li>
        <li>Adding them gives LSB: cos(2&pi;(f_c - f_m)t)</li>
        <li>Subtracting them gives USB: cos(2&pi;(f_c + f_m)t)</li>
      </ul>
    `,
    procedure: [
      "Select 'Experiment 3: Single Sideband Suppressed Carrier (SSB-SC)' from the sidebar.",
      "Observe the modulated wave. Unlike standard AM and DSB-SC, the single-tone SSB-SC modulated wave has a constant envelope (flat line) because it consists of a single pure sine wave at $f_c + f_m$ or $f_c - f_m$!",
      "Verify this by looking at the Spectrum Analyzer. Toggle between 'Upper Sideband (USB)' and 'Lower Sideband (LSB)' options.",
      "Observe that the spectrum displays only one spike: at $f_c + f_m$ for USB, or $f_c - f_m$ for LSB. The carrier ($f_c$) and opposite sideband are completely suppressed.",
      "Perform coherent detection to recover the message signal. Verify that the output is a clean sine wave."
    ],
    blocks: [
      { name: "Message Generator", desc: "$m(t) = A_m \\cos(2\\pi f_m t)$", type: "source", tp: "TP1" },
      { name: "90° Phase Shifters", desc: "Shifts message to $\\sin(2\\pi f_m t)$ and carrier to $\\sin(2\\pi f_c t)$", type: "process" },
      { name: "Product Modulators", desc: "PM1: cos*cos, PM2: sin*sin", type: "process" },
      { name: "Adder / Subtractor", desc: "Adds for LSB, subtracts for USB", type: "process", tp: "TP2" },
      { name: "Demodulator (Coherent)", desc: "Recovers the single sideband tone", type: "process", tp: "TP3" }
    ],
    defaults: {
      ssbMessageAmp: 2.0,
      ssbMessageFreq: 200,
      ssbCarrierAmp: 3.0,
      ssbCarrierFreq: 2500,
      ssbType: "usb" // "usb" or "lsb"
    },
    quiz: [
      {
        question: "What is the bandwidth of a single-tone SSB-SC signal compared to a DSB-SC signal?",
        options: [
          "SSB-SC bandwidth is twice that of DSB-SC.",
          "SSB-SC bandwidth is half that of DSB-SC (BW = f_m instead of 2*f_m).",
          "SSB-SC bandwidth is zero.",
          "They have the exact same bandwidth."
        ],
        correct: 1,
        explanation: "A DSB-SC signal contains both upper and lower sidebands, occupying a bandwidth of 2*f_m. Since SSB-SC transmits only one sideband, its bandwidth is cut in half to f_m."
      },
      {
        question: "Why does the envelope of a single-tone SSB-SC wave appear as a constant amplitude (DC-like line) on the oscilloscope?",
        options: [
          "The transmitter is turned off.",
          "Because a single tone SSB-SC signal is mathematically a single pure frequency sine wave.",
          "The oscilloscope is broken.",
          "The phase shifters cancel out all AC components."
        ],
        correct: 1,
        explanation: "A single-tone SSB-SC wave (USB) is cos(2*pi*(f_c + f_m)t). This is a single, pure sinusoidal wave with constant amplitude. Hence, its envelope is a flat constant line, unlike the fluctuating envelopes of standard AM or DSB-SC."
      },
      {
        question: "Which component in the Phase Shift generator must provide a flat 90-degree phase shift across all frequencies of a wideband voice signal?",
        options: [
          "The local oscillator.",
          "A High-Pass RC Filter.",
          "The Hilbert Transformer.",
          "The Product Modulator."
        ],
        correct: 2,
        explanation: "For wideband signals (like human voice), a standard RC network cannot shift all frequency components by exactly 90 degrees. A Hilbert Transformer is required to provide a uniform 90-degree phase shift across the entire message bandwidth."
      }
    ]
  },

  fm: {
    id: "fm",
    title: "Frequency Modulation (FM)",
    aim: "To investigate the waveforms, spectrum, modulation index, and demodulation of Frequency Modulation (Angle Modulation).",
    theory: `
      <p>Frequency Modulation (FM) is a form of angle modulation where the instantaneous frequency of the carrier is varied in linear proportion with the instantaneous amplitude of the message signal. The amplitude of the carrier remains constant.</p>
      <p>The mathematical expression for an FM wave is:</p>
      <div class="formula">s(t) = A_c &middot; cos[2&pi; f_c t + &beta; &middot; sin(2&pi; f_m t)]</div>
      <p>Where:</p>
      <ul>
        <li><strong>&beta; = &Delta;f / f_m</strong> is the FM modulation index.</li>
        <li><strong>&Delta;f</strong> is the peak frequency deviation, representing the maximum shift away from the carrier frequency.</li>
        <li><strong>f_m</strong> is the frequency of the modulating message signal.</li>
      </ul>
      <p><strong>FM Spectrum (Bessel Functions):</strong></p>
      <p>Unlike AM, which has only two sidebands, an FM wave has an infinite number of sidebands spaced at <strong>f_c &plusmn; n&middot;f_m</strong> (where n = 1, 2, 3...). The amplitudes of these sidebands are determined by Bessel functions of the first kind, <strong>J_n(&beta;)</strong>. The effective bandwidth of an FM wave is approximated using <strong>Carson's Rule</strong>:</p>
      <div class="formula">BW &approx; 2 &middot; (&Delta;f + f_m) = 2 &middot; f_m &middot; (&beta; + 1)</div>
      <p><strong>Demodulation:</strong> FM demodulators convert frequency variations back into voltage variations. This is typically done using a <em>frequency discriminator</em> (a differentiator that converts FM to AM, followed by an envelope detector) or a <em>Phase-Locked Loop (PLL)</em> receiver.</p>
    `,
    procedure: [
      "Select 'Experiment 4: Frequency Modulation (FM)' from the sidebar.",
      "Observe the modulated wave: notice how the waves pack closer together (higher frequency) during the positive peaks of the message signal, and spread apart (lower frequency) during negative peaks.",
      "Vary the Frequency Deviation ($\\Delta f$) slider and observe how the maximum and minimum frequencies in the FM wave change.",
      "Check the Spectrum Analyzer. Observe the multiple sideband spikes surrounding the carrier $f_c$, spaced at intervals of $f_m$. Observe how their amplitudes change dynamically as you vary $\\beta$ (via $\\Delta f$).",
      "Examine the demodulated output. It tracks the instantaneous frequency changes, reconstructing the original sine wave message.",
      "Record various configurations to the report logger, noticing the bandwidth expansion according to Carson's Rule."
    ],
    blocks: [
      { name: "Message Generator", desc: "$m(t) = A_m \\cos(2\\pi f_m t)$", type: "source", tp: "TP1" },
      { name: "VCO (Voltage Controlled Osc)", desc: "Varies frequency based on input amplitude: $f(t) = f_c + k_f m(t)$", type: "process", tp: "TP2" },
      { name: "Slope Detector / LPF", desc: "Converts frequency change to amplitude, filters carrier", type: "process", tp: "TP3" }
    ],
    defaults: {
      fmMessageAmp: 2.0,
      fmMessageFreq: 150,
      fmCarrierAmp: 3.0,
      fmCarrierFreq: 2500,
      fmDeviation: 600, // Delta f in Hz
    },
    quiz: [
      {
        question: "According to Carson's Rule, what is the bandwidth of an FM signal with a frequency deviation of 5 kHz and a modulating frequency of 1 kHz?",
        options: [
          "6 kHz",
          "10 kHz",
          "12 kHz",
          "2 kHz"
        ],
        correct: 2,
        explanation: "Carson's Rule states BW = 2*(Delta_f + f_m). Here, BW = 2*(5 kHz + 1 kHz) = 2*6 kHz = 12 kHz."
      },
      {
        question: "What does the spacing between sidebands in the spectrum of an FM signal represent?",
        options: [
          "The carrier frequency.",
          "The frequency deviation.",
          "The message signal frequency.",
          "The amplitude of the carrier."
        ],
        correct: 2,
        explanation: "In FM, sidebands appear at frequencies f_c +/- n*f_m, where n is an integer. Thus, the sidebands are spaced exactly f_m (the message frequency) apart."
      },
      {
        question: "What remains constant in a frequency modulated wave?",
        options: [
          "The instantaneous phase.",
          "The carrier amplitude.",
          "The carrier frequency.",
          "The bandwidth."
        ],
        correct: 1,
        explanation: "In frequency modulation, the carrier's frequency varies with the message signal, but its amplitude remains constant."
      }
    ]
  },

  pam: {
    id: "pam",
    title: "Sampling & Reconstruction (PAM)",
    aim: "To demonstrate the Sampling Theorem, the effect of aliasing when the Nyquist rate is violated, and reconstruction using a low-pass filter.",
    theory: `
      <p>Sampling is the process of converting a continuous-time analog signal into a discrete-time signal by taking samples of the signal at periodic intervals. Pulse Amplitude Modulation (PAM) is a basic analog pulse modulation scheme where the amplitudes of a sequence of pulses are varied in proportion to the samples of the message signal.</p>
      <p><strong>Nyquist-Shannon Sampling Theorem:</strong></p>
      <p>To reconstruct a band-limited continuous signal perfectly from its samples, the sampling frequency <strong>f_s</strong> must be greater than or equal to twice the maximum frequency component <strong>f_m</strong> of the signal:</p>
      <div class="formula">f_s &ge; 2 &middot; f_m</div>
      <p>The rate <strong>2 &middot; f_m</strong> is called the <strong>Nyquist Rate</strong>.</p>
      <p><strong>Aliasing:</strong></p>
      <p>If <strong>f_s < 2 &middot; f_m</strong>, high frequency components fold back into the signal spectrum, appearing as lower frequencies. This spectral overlap is called <em>aliasing</em>, which causes irreversible distortion and makes perfect reconstruction impossible.</p>
      <p><strong>Signal Reconstruction:</strong></p>
      <p>Reconstruction is performed by passing the sampled PAM signal through an analog Low-Pass Filter (LPF) with a cutoff frequency <strong>f_c</strong> such that: <strong>f_m &le; f_c &le; f_s - f_m</strong>. In the frequency domain, the LPF extracts the original baseband spectrum and filters out all high-frequency sampling images (located at $f_s \pm f_m$, $2f_s \pm f_m$, etc.).</p>
    `,
    procedure: [
      "Select 'Experiment 5: Sampling & Reconstruction (PAM)' from the sidebar.",
      "Observe the sampled pulse train on the oscilloscope. This represents Pulse Amplitude Modulation (PAM).",
      "Observe the spectrum of the sampled signal. Notice that it contains the original message component at $f_m$, along with infinite replication sidebands centered around $f_s, 2f_s, 3f_s$, etc.",
      "Set the message frequency ($f_m$) to 200 Hz and the Sampling Frequency ($f_s$) to a high value like 1500 Hz (well above Nyquist rate). Notice the recovered demodulated wave is a clean sine wave.",
      "Decrease the Sampling Frequency ($f_s$) below 400 Hz (e.g. 250 Hz). Observe that $f_s < 2f_m$. Look at the spectrum: the sidebands overlap the baseband. Look at the reconstructed wave: it is a distorted sine wave with a much lower 'alias' frequency. This is aliasing.",
      "Adjust the Reconstruction LPF Cutoff slider to see how narrowing or widening the filter affects the smoothness and harmonics of the reconstructed signal."
    ],
    blocks: [
      { name: "Analog Message Source", desc: "$m(t) = A_m \\cos(2\\pi f_m t)$", type: "source", tp: "TP1" },
      { name: "Sampling Pulse Train", desc: "Pulse generator at frequency $f_s$", type: "source", tp: "TP2" },
      { name: "Sample & Hold / PAM Circuit", desc: "Multiplies message with pulse train", type: "process", tp: "TP3" },
      { name: "Reconstruction LPF", desc: "Low-pass filter with cutoff $f_c$ to extract message", type: "process", tp: "TP4" }
    ],
    defaults: {
      pamMessageAmp: 2.0,
      pamMessageFreq: 150,
      pamSamplingFreq: 1200, // Hz
      pamPulseWidth: 15, // duty cycle %
      pamCutoffFreq: 300, // Hz (LPF cutoff)
    },
    quiz: [
      {
        question: "What is the Nyquist sampling rate for a message signal containing a maximum frequency component of 3.4 kHz?",
        options: [
          "3.4 kHz",
          "1.7 kHz",
          "6.8 kHz",
          "10 kHz"
        ],
        correct: 2,
        explanation: "The Nyquist rate is defined as twice the maximum signal frequency: 2 * f_m = 2 * 3.4 kHz = 6.8 kHz."
      },
      {
        question: "What happens in the frequency spectrum when the sampling frequency f_s is less than the Nyquist rate?",
        options: [
          "The spectrum becomes entirely blank.",
          "The replicas of the signal spectrum overlap with the baseband spectrum, causing aliasing.",
          "The carrier frequency increases.",
          "All high frequency components are automatically amplified."
        ],
        correct: 1,
        explanation: "When sampling below the Nyquist rate, the frequency sidebands centered at f_s overlap with the baseband signal. This overlap is known as aliasing, and it prevents perfect reconstruction."
      },
      {
        question: "Which component is used to reconstruct the original continuous analog signal from its sampled PAM representation?",
        options: [
          "An envelope detector.",
          "A high-pass filter.",
          "A low-pass filter.",
          "A voltage-controlled oscillator."
        ],
        correct: 2,
        explanation: "A low-pass filter with a cutoff frequency set just above the maximum message frequency is used to select the baseband frequency spectrum and reject all high-frequency sampling components, thereby recovering the smooth continuous analog wave."
      }
    ]
  }
};

// Export to window object for browser access
if (typeof window !== "undefined") {
  window.experimentsData = experimentsData;
}
