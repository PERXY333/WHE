// --- AUDIO VISUALIZER SETUP ---
const VISUALIZER = {
    audioContext: null,
    analyser: null,
    // NEW: GainNode for volume control (needed for "blurred music")
    gainNode: null, 
    timeData: null, 
    canvas: null,
    ctx: null,
    WIDTH: 0, 
    HEIGHT: 0, 
    audioElement: null, 
    // NEW: Volume settings
    MAX_VOLUME: 1.0, 
    DUCKED_VOLUME: 0.2, 
    VOLUME_TRANSITION_TIME: 0.5, // 0.5 second fade
};

// Function to set canvas dimensions (needed on load and resize)
const setCanvasDimensions = () => {
    if (VISUALIZER.canvas) {
        VISUALIZER.WIDTH = VISUALIZER.canvas.clientWidth;
        VISUALIZER.HEIGHT = VISUALIZER.canvas.clientHeight;
        
        VISUALIZER.canvas.width = VISUALIZER.WIDTH;
        VISUALIZER.canvas.height = VISUALIZER.HEIGHT;
    }
};

// NEW: Function to smoothly change volume (the "blurred music" effect)
function setAudioGain(targetVolume) {
    if (!VISUALIZER.gainNode || !VISUALIZER.audioContext) return;

    const currentTime = VISUALIZER.audioContext.currentTime;
    
    // Use setTargetAtTime for a smooth, exponential transition
    VISUALIZER.gainNode.gain.setTargetAtTime(
        targetVolume, 
        currentTime, 
        VISUALIZER.VOLUME_TRANSITION_TIME / 3 
    );
}

function setupAnalyser(source) {
    VISUALIZER.analyser = VISUALIZER.audioContext.createAnalyser();
    VISUALIZER.analyser.fftSize = 2048; 
    
    // NEW: Create the GainNode here
    VISUALIZER.gainNode = VISUALIZER.audioContext.createGain();
    VISUALIZER.gainNode.gain.value = VISUALIZER.MAX_VOLUME; 
    
    const bufferLength = VISUALIZER.analyser.fftSize;
    VISUALIZER.timeData = new Uint8Array(bufferLength);

    source.connect(VISUALIZER.analyser);
    // CRITICAL CHANGE: Audio flow is Source -> Analyser -> Gain -> Destination
    VISUALIZER.analyser.connect(VISUALIZER.gainNode);
    VISUALIZER.gainNode.connect(VISUALIZER.audioContext.destination);
}

function startAudioAndVisualizer() {
    VISUALIZER.canvas = document.getElementById('audio-visualizer');
    VISUALIZER.audioElement = document.getElementById('background-audio');

    if (VISUALIZER.audioContext && VISUALIZER.audioContext.state === 'running') {
        return;
    }

    const overlay = document.getElementById('audio-prompt-overlay');
    overlay.classList.add('hidden');
    
    setCanvasDimensions();
    window.addEventListener('resize', setCanvasDimensions);

    if (!VISUALIZER.audioContext) {
        VISUALIZER.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    if (VISUALIZER.audioContext.state === 'suspended') {
        VISUALIZER.audioContext.resume();
    }

    VISUALIZER.ctx = VISUALIZER.canvas.getContext('2d');
    
    let source;
    try {
        source = VISUALIZER.audioContext.createMediaElementSource(VISUALIZER.audioElement);
        VISUALIZER.audioElement.play().catch(e => {
            console.error("Audio playback failed after user interaction.", e);
        });
        setupAnalyser(source);
        drawVisualizer(); // Start the drawing loop
    } catch (e) {
        console.error("Failed to connect audio element to visualizer.", e);
    }
}

function drawVisualizer() {
    if (!VISUALIZER.analyser) return;

    requestAnimationFrame(drawVisualizer);

    const ctx = VISUALIZER.ctx;
    const WIDTH = VISUALIZER.WIDTH;
    const HEIGHT = VISUALIZER.HEIGHT;

    VISUALIZER.analyser.getByteTimeDomainData(VISUALIZER.timeData);
    ctx.clearRect(0, 0, WIDTH, HEIGHT); 

    ctx.lineWidth = 2; 
    ctx.strokeStyle = 'rgba(249, 1, 1, 1)'; 
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(251, 251, 255, 1)'; 

    ctx.beginPath();

    const sliceWidth = WIDTH * 1.0 / VISUALIZER.analyser.fftSize; 
    let x = 0;

    for (let i = 0; i < VISUALIZER.analyser.fftSize; i++) { 
        const v = VISUALIZER.timeData[i] / 128.0; 
        const y = v * HEIGHT / 2; 

        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }

        x += sliceWidth;
    }

    ctx.lineTo(WIDTH, HEIGHT / 2); 
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent'; 
}


// --- MAIN DOM CONTENT SCRIPT ---
document.addEventListener('DOMContentLoaded', () => {
    const startButton = document.getElementById('start-audio-button');
    startButton.addEventListener('click', startAudioAndVisualizer);

    const logoContainer = document.getElementById('logo-container'); 
    const logo = document.querySelector('.main-logo');
    const titleContainer = document.getElementById('title-container'); 
    const boxCount = 3; 
    
    let isAnimating = false; 

    const ANIMATION_DURATION = 2000; 
    const INTRO_DELAY = 1000; 
    const ITEM_SPAWN_DURATION = 800; 

    const menuData = [
        { text: "Dashboard", image: "../pictures/cha.jpg" },
        { text: "Settings", image: "../pictures/cha.jpg" },
        { text: "Profile", image: "../pictures/cha.jpg" }
    ];
    
    const blurredOverlay = document.createElement('div');
    blurredOverlay.classList.add('blurred-overlay');
    document.body.appendChild(blurredOverlay);

    function spawnItems() {
        const itemWidth = 200; 
        const itemHeight = 60; 
        const spacing = 30; 
        const itemStackHeight = itemHeight + spacing; 
        const stackHeight = boxCount * itemStackHeight - spacing;
        
        const logoHalfScaledWidth = 100; 
        const menuOffset = 15;       
        const distanceToMove = logoHalfScaledWidth + menuOffset + (itemWidth / 2);
        const finalX = -1 * distanceToMove; 

        for (let i = 0; i < boxCount; i++) {
            const data = menuData[i];
            
            const box = document.createElement('div');
            box.classList.add('item-box');
            
            const img = document.createElement('img');
            img.classList.add('item-image');
            img.src = data.image; 
            img.alt = data.text;
            box.appendChild(img);
            
            const textSpan = document.createElement('span');
            textSpan.textContent = data.text;
            box.appendChild(textSpan);

            box.addEventListener('click', () => {
                alert(`Clicked ${data.text}!`);
            });

            logoContainer.appendChild(box); 
            const topOffset = (i * itemStackHeight) - (stackHeight / 2);

            setTimeout(() => {
                box.style.transform = `translate(${finalX}px, ${topOffset}px)`; 
                box.classList.add('visible'); 
            }, 10); 
        }
    }

    function resetItems() {
        logoContainer.querySelectorAll('.item-box').forEach(box => {
            box.classList.remove('visible'); 
            box.style.opacity = '0'; 
            
            setTimeout(() => {
                box.remove();
            }, 50); 
        });
    }

    function startStaggeredFade() {
        logoContainer.classList.add('show');
        logo.classList.add('show');
        
        setTimeout(() => {
            titleContainer.classList.add('show');
            attachClickListener();
        }, INTRO_DELAY);
    }
    
    function attachClickListener() {
        logo.style.cursor = 'pointer'; 
        
        logo.addEventListener('click', function() {
            if (isAnimating) {
                return; 
            }

            // Resume AudioContext if suspended (required by some browsers on first click)
            if (VISUALIZER.audioContext && VISUALIZER.audioContext.state === 'suspended') {
                VISUALIZER.audioContext.resume();
                VISUALIZER.audioElement.play();
            }
            
            isAnimating = true; 
            const isActive = logo.classList.contains('active');
            
            if (isActive) {
                // RESTORE FULL VOLUME (UN-BLUR MUSIC)
                setAudioGain(VISUALIZER.MAX_VOLUME); 
                
                resetItems(); 
                
                logo.classList.remove('active');
                titleContainer.classList.remove('active');
                
                blurredOverlay.classList.remove('active'); 

                setTimeout(() => {
                    isAnimating = false;
                }, ANIMATION_DURATION); 
                
            } else {
                // DUCK VOLUME (BLUR MUSIC)
                setAudioGain(VISUALIZER.DUCKED_VOLUME); 
                
                logo.classList.add('active');
                titleContainer.classList.add('active'); 
                
                blurredOverlay.classList.add('active');

                setTimeout(() => {
                    spawnItems();
                    
                    setTimeout(() => {
                        isAnimating = false;
                    }, ITEM_SPAWN_DURATION);

                }, ANIMATION_DURATION); 
            }
        });
    }
    
    // 5. Ripple Effect
    document.body.addEventListener('click', createRipple);
    document.body.addEventListener('touchstart', createRipple);

    function createRipple(e) {
        if (e.target.closest('.clickable-logo') || e.target.closest('.item-box') || e.target.closest('#audio-prompt-overlay')) {
            return; 
        }

        const clientX = e.clientX || e.touches[0].clientX;
        const clientY = e.clientY || e.touches[0].clientY;

        const ripple = document.createElement('div');
        ripple.classList.add('ripple');
        
        ripple.style.left = `${clientX}px`;
        ripple.style.top = `${clientY}px`;
        
        document.body.appendChild(ripple);

        ripple.addEventListener('animationend', () => {
            ripple.remove();
        });
    }

    startStaggeredFade();
});