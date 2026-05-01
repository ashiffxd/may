const { useState, useEffect, useRef } = React;

// --- Sound Synthesizer (No external files needed) ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

const playSound = (type) => {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  
  const osc = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  osc.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  const now = audioCtx.currentTime;

  if (type === 'hit') {
    // Sharp high pitch for bat hit
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
    gainNode.gain.setValueAtTime(1, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'cheer') {
    // White noise for crowd cheer
    const bufferSize = audioCtx.sampleRate * 2; // 2 seconds
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    
    // Filter to make it sound more like a crowd
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1000;
    
    noise.connect(filter);
    filter.connect(gainNode);
    
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.3, now + 0.5);
    gainNode.gain.linearRampToValueAtTime(0, now + 2);
    
    noise.start(now);
    noise.stop(now + 2);
  } else if (type === 'wicket') {
    // Low drop for wicket
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.5);
    gainNode.gain.setValueAtTime(0.8, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    osc.start(now);
    osc.stop(now + 0.5);
  }
};

// --- Main Application ---
const App = () => {
  // Game States: 'ENTRY', 'PLAYING', 'WON', 'LOST'
  const [gameState, setGameState] = useState('ENTRY');
  
  // Game Variables
  const [target, setTarget] = useState(0);
  const [runs, setRuns] = useState(0);
  const [balls, setBalls] = useState(6);
  const [history, setHistory] = useState([]); // Array of strings/numbers
  const [attempts, setAttempts] = useState(1);
  const [commentary, setCommentary] = useState("Only legends finish this...");
  
  // Settings
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [clutchMode, setClutchMode] = useState(false);
  const [showSecret, setShowSecret] = useState(false);

  // Refs for animations
  const appRef = useRef(null);
  const clutchTextRef = useRef(null);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      const runsNeeded = target - runs;
      if (runsNeeded <= 6 && balls <= 2 && runsNeeded > 0) {
        if (!clutchMode) {
          setClutchMode(true);
          triggerClutchAnimation();
        }
      } else {
        setClutchMode(false);
      }
    }
  }, [runs, balls, target, gameState]);

  const triggerClutchAnimation = () => {
    if (clutchTextRef.current) {
      gsap.fromTo(clutchTextRef.current, 
        { opacity: 0, scale: 0.5 },
        { opacity: 1, scale: 1, duration: 0.5, yoyo: true, repeat: 3, ease: "power2.inOut" }
      );
    }
  };

  const initGame = () => {
    // Smart difficulty: base 12-15, +1 for each extra attempt
    const baseTarget = Math.floor(Math.random() * 4) + 12; 
    const finalTarget = baseTarget + (attempts - 1);
    
    setTarget(finalTarget);
    setRuns(0);
    setBalls(6);
    setHistory([]);
    setGameState('PLAYING');
    setClutchMode(false);
    setCommentary(`Need ${finalTarget} runs in 6 balls. You got this, Arpit!`);
    
    if (audioCtx.state === 'suspended') audioCtx.resume();
  };

  const getCommentary = (outcome) => {
    const comments = {
      'W': ["WICKET! The crowd goes dead silent 😭", "BOWLED HIM! Pressure got to you...", "Oh no! A crucial wicket falls!"],
      0: ["Dot ball... pressure building 😬", "Solid defense, but you need runs!", "Straight to the fielder."],
      1: ["Just a single. Need boundaries!", "Quick single taken. Sensible.", "Rotates the strike."],
      2: ["Good running! Pushed for two.", "Two runs. Keeping the scoreboard ticking.", "Excellent placement for a couple."],
      3: ["Three runs! Rare but effective.", "Great effort in the deep, they save a run."],
      4: ["FOUR! Arpit is heating up 🔥", "CRACKING SHOT! One bounce over the rope.", "Beautiful timing! Four runs!"],
      6: ["SIX!! HELICOPTER SHOT 💥", "OUT OF THE PARK! What a strike!", "MASSIVE SIX! Dhoni style finish! 🚁"]
    };
    
    const options = comments[outcome];
    return options[Math.floor(Math.random() * options.length)];
  };

  const playBall = (shotType) => {
    if (balls === 0 || gameState !== 'PLAYING') return;

    let outcome;
    const rand = Math.random();
    
    // Base probabilities based on shot type
    // Modify wicket chance based on attempts (smart difficulty)
    const extraWicketChance = (attempts - 1) * 0.02; 

    if (shotType === 'DEFENSIVE') {
      const wicketProb = 0.02 + extraWicketChance;
      if (rand < wicketProb) outcome = 'W';
      else if (rand < 0.4) outcome = 0;
      else if (rand < 0.8) outcome = 1;
      else if (rand < 0.95) outcome = 2;
      else outcome = 4; // rare boundary
    } 
    else if (shotType === 'NORMAL') {
      const wicketProb = 0.05 + extraWicketChance;
      if (rand < wicketProb) outcome = 'W';
      else if (rand < 0.2) outcome = 0;
      else if (rand < 0.5) outcome = 1;
      else if (rand < 0.7) outcome = 2;
      else if (rand < 0.9) outcome = 4;
      else outcome = 6;
    }
    else if (shotType === 'POWER') {
      const wicketProb = 0.15 + extraWicketChance;
      if (rand < wicketProb) outcome = 'W';
      else if (rand < 0.3) outcome = 0; // Swing and a miss
      else if (rand < 0.4) outcome = 1;
      else if (rand < 0.5) outcome = 2;
      else if (rand < 0.75) outcome = 4;
      else outcome = 6;
    }

    // Update state
    setBalls(prev => prev - 1);
    setHistory(prev => [...prev, outcome]);
    setCommentary(getCommentary(outcome));

    // Sounds
    if (soundEnabled) {
      if (outcome === 'W') {
        playSound('wicket');
      } else {
        playSound('hit');
        if (outcome === 4 || outcome === 6) {
           setTimeout(() => playSound('cheer'), 300);
        }
      }
    }

    // Check Win/Loss
    const newRuns = runs + (outcome === 'W' ? 0 : outcome);
    setRuns(newRuns);

    const ballsLeft = balls - 1;

    if (newRuns >= target) {
      // WIN
      setTimeout(() => {
        setGameState('WON');
        if (soundEnabled) playSound('cheer');
        triggerWinEffects();
      }, 1000);
    } else if (outcome === 'W' || ballsLeft === 0) {
      // LOSE
      setTimeout(() => {
        setGameState('LOST');
        setAttempts(prev => prev + 1);
      }, 1500);
    }
  };

  const triggerWinEffects = () => {
    // Confetti explosion
    const duration = 3000;
    const end = Date.now() + duration;

    (function frame() {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: ['#fbbf24', '#ffffff', '#3b82f6']
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: ['#fbbf24', '#ffffff', '#3b82f6']
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    }());
  };

  // Renders
  const renderBallTracker = () => {
    // Pad history to always show 6 circles
    const filledHistory = [...history];
    while (filledHistory.length < 6) {
      filledHistory.push(null);
    }

    return (
      <div className="ball-tracker">
        {filledHistory.map((val, idx) => {
          let className = "ball-circle";
          if (val !== null) {
            className += " filled";
            if (val === 'W') className += " wicket";
            if (val === 4 || val === 6) className += " boundary";
          }
          return (
            <div key={idx} className={className}>
              {val !== null ? val : ''}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className={`app-container ${clutchMode ? 'clutch-active' : ''}`} ref={appRef}>
      <div className="stadium-bg"></div>
      {clutchMode && <div className="clutch-overlay"></div>}
      {clutchMode && <div className="clutch-text" ref={clutchTextRef}>DHONI MODE ACTIVATED 🔥</div>}

      <button className="sound-toggle" onClick={() => setSoundEnabled(!soundEnabled)}>
        {soundEnabled ? '🔊' : '🔇'}
      </button>

      <div className="game-area">
        {/* ENTRY SCREEN */}
        {gameState === 'ENTRY' && (
          <div className="screen glass-panel" style={{ padding: '3rem 2rem' }}>
            <h1>Arpit's Final Over Challenge</h1>
            <p className="message-text">Only legends finish this...</p>
            <button className="btn btn-primary" onClick={initGame} style={{ fontSize: '1.5rem', padding: '1rem 3rem' }}>
              Start Match
            </button>
          </div>
        )}

        {/* PLAYING SCREEN */}
        {gameState === 'PLAYING' && (
          <div className="screen glass-panel" style={{ padding: '2rem' }}>
            <div className="scoreboard">
              <div className="score-box">
                <span className="score-label">Runs Needed</span>
                <span className="score-value">{Math.max(0, target - runs)}</span>
              </div>
              <div className="score-box">
                <span className="score-label">Target Runs</span>
                <span className="score-value">{target}</span>
              </div>
              <div className="score-box">
                <span className="score-label">Balls Left</span>
                <span className="score-value" style={{ color: balls <= 2 ? 'var(--accent-red)' : 'inherit' }}>{balls}</span>
              </div>
            </div>

            <div className="commentary-box">
              {commentary}
            </div>

            {renderBallTracker()}

            <div className="controls-grid">
              <button className="btn btn-action btn-defensive" onClick={() => playBall('DEFENSIVE')}>
                <span>🛡️</span>
                Defensive
              </button>
              <button className="btn btn-action btn-normal" onClick={() => playBall('NORMAL')}>
                <span>🏏</span>
                Normal
              </button>
              <button className="btn btn-action btn-power" onClick={() => playBall('POWER')}>
                <span>💥</span>
                Power Hit
              </button>
            </div>
          </div>
        )}

        {/* WON SCREEN */}
        {gameState === 'WON' && (
          <div className="screen" style={{ zIndex: 10 }}>
            <h1 className="win-text">HAPPY BIRTHDAY ARPIT 🎂🔥</h1>
            <div className="glass-panel" style={{ padding: '2rem', marginTop: '1rem' }}>
              <p className="message-text">
                You finished it like Dhoni. Calm. Clutch. Legendary.<br/><br/>
                Proud to have you as my friend ❤️
              </p>
              <button className="btn btn-primary" onClick={initGame}>
                Play Again 🏆
              </button>
            </div>
          </div>
        )}

        {/* LOST SCREEN */}
        {gameState === 'LOST' && (
          <div className="screen glass-panel" style={{ padding: '3rem 2rem' }}>
            <h2 style={{ color: 'var(--accent-red)', fontSize: '3rem', marginBottom: '1rem' }}>You fell short...</h2>
            {history[history.length - 1] === 'W' && <p className="message-text" style={{color: 'var(--accent-red)'}}>BOWLED OUT!</p>}
            <p className="message-text">
              Target increased to {target + 1} 😈<br/>
              Pressure makes legends... try again!
            </p>
            <button className="btn btn-primary" onClick={initGame}>
              Retry Match
            </button>
          </div>
        )}
      </div>

      {/* EASTER EGG */}
      <div className="secret-ball" onClick={() => setShowSecret(true)}></div>
      
      <div className={`secret-overlay ${showSecret ? 'show' : ''}`} onClick={() => setShowSecret(false)}></div>
      <div className={`secret-modal ${showSecret ? 'show' : ''}`}>
        <h3>THALA FOR A REASON</h3>
        <p>7 letters in "Friends". <br/>7 letters in "Cricket".<br/> Coincidence? I think not.</p>
        <p><strong>Happy Birthday Bitch 🚁🏏</strong></p>
        <button className="btn btn-primary" onClick={() => setShowSecret(false)}>Close</button>
      </div>

    </div>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
