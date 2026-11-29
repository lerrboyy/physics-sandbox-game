// Tumbleworks — synthesised sound.
// One job: every sound effect, made with Web Audio, no audio files.
(function () {
  'use strict';

  function makeAudio() {
    var ctx = null;
    var muted = false;
    var lastThud = 0;

    function ensure() {
      if (!ctx) {
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          ctx = new AC();
        } catch (e) { ctx = null; }
      }
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return ctx;
    }

    // A short burst of filtered noise + a low sine thump.
    function burst(freq, dur, gain, type) {
      var c = ensure();
      if (!c || muted) return;
      var t = c.currentTime;
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    function noiseBurst(dur, gain, filterFreq) {
      var c = ensure();
      if (!c || muted) return;
      var t = c.currentTime;
      var len = Math.max(1, Math.floor(c.sampleRate * dur));
      var buf = c.createBuffer(1, len, c.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = c.createBufferSource();
      src.buffer = buf;
      var f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filterFreq || 800;
      var g = c.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(c.destination);
      src.start(t);
    }

    return {
      unlock: ensure,
      setMuted: function (m) { muted = m; },
      isMuted: function () { return muted; },
      thud: function () {
        var now = performance.now();
        if (now - lastThud < 90) return; // don't machine-gun the thuds
        lastThud = now;
        burst(90, 0.12, 0.25);
        noiseBurst(0.08, 0.12, 500);
      },
      knock: function () { burst(220, 0.08, 0.18, 'triangle'); },
      ping: function () { burst(660, 0.16, 0.12, 'triangle'); },
      creak: function () { burst(140, 0.25, 0.08, 'sawtooth'); },
      snap: function () { noiseBurst(0.12, 0.3, 2400); burst(180, 0.1, 0.2, 'square'); },
      boom: function () {
        burst(55, 0.7, 0.5);
        noiseBurst(0.5, 0.4, 300);
      },
      chime: function () {
        burst(523, 0.25, 0.18, 'sine');
        setTimeout(function () { burst(659, 0.25, 0.18, 'sine'); }, 110);
        setTimeout(function () { burst(784, 0.4, 0.2, 'sine'); }, 220);
      },
      click: function () { burst(880, 0.05, 0.08, 'sine'); },
    };
  }

  window.TW_AUDIO = { makeAudio: makeAudio };
})();
