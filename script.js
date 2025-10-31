document.addEventListener('DOMContentLoaded', () => {
    // --- SELETORES DE ELEMENTOS ATUALIZADOS ---
    const authContainer = document.getElementById('auth-container');
    const appContainer = document.getElementById('app-container');
    const loginWrapper = document.getElementById('login-wrapper');
    const registerWrapper = document.getElementById('register-wrapper');
    
    // Novo: Modal do Admin
    const adminModalOverlay = document.getElementById('admin-modal-overlay');

    // Formulários
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const vehicleForm = document.getElementById('vehicle-form');

    // Botões e Links
    const showRegisterLink = document.getElementById('show-register');
    const showLoginLink = document.getElementById('show-login');
    const logoutBtn = document.getElementById('logout-btn');
    const toggleDoorBtn = document.getElementById('toggle-door-btn');
    const adminPanelBtn = document.getElementById('admin-panel-btn');
    const closeAdminPanelBtn = document.getElementById('close-admin-panel-btn');
    const toggleAlarmBtn = document.getElementById('toggle-alarm-btn');

    // Elementos da Garagem e App
    const garageDoor = document.getElementById('garage-door');
    const garageLight = document.querySelector('.garage-light');
    const carArea = document.getElementById('car-area');
    const welcomeMessage = document.getElementById('welcome-message');
    const weatherInfo = document.getElementById('weather-info');
    const adminUserList = document.getElementById('admin-user-list');

    let currentUser = null;
    let isAlarmActive = false;
    let isAlarmTriggered = false;

    // --- API FUNCTIONS ---
    const API_BASE = 'http://localhost:3000/api';

    // Função para fazer requisições à API
    const apiRequest = async (endpoint, options = {}) => {
        try {
            const response = await fetch(`${API_BASE}${endpoint}`, {
                headers: {
                    'Content-Type': 'application/json',
                    ...options.headers
                },
                ...options
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: `HTTP error! status: ${response.status}` }));
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('API request failed:', error);
            throw error;
        }
    };

    // --- LÓGICA DE AUTENTICAÇÃO ---

    showRegisterLink.addEventListener('click', (e) => {
        e.preventDefault();
        loginWrapper.style.display = 'none';
        registerWrapper.style.display = 'block';
    });

    showLoginLink.addEventListener('click', (e) => {
        e.preventDefault();
        registerWrapper.style.display = 'none';
        loginWrapper.style.display = 'block';
    });

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('register-username').value.trim();
        const password = document.getElementById('register-password').value.trim();

        if (!username || !password) {
            alert('Preencha todos os campos (username e password).');
            return;
        }

        try {
            await apiRequest('/users/register', {
                method: 'POST',
                body: JSON.stringify({ username, password })
            });
            alert('Conta criada com sucesso! Faça o login.');
            showLoginLink.click();
            registerForm.reset();
        } catch (error) {
            alert('Erro ao criar conta: ' + error.message);
        }
    });

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value.trim();

        if (!username || !password) {
            alert('Preencha todos os campos (username e password).');
            return;
        }

        try {
            const response = await apiRequest('/users/login', {
                method: 'POST',
                body: JSON.stringify({ username, password })
            });
            currentUser = response.user;
            showApp();
        } catch (error) {
            alert('Erro ao fazer login: ' + error.message);
        }
    });
    
    logoutBtn.addEventListener('click', () => {
        currentUser = null;
        authContainer.style.display = 'block';
        appContainer.style.display = 'none';
        adminModalOverlay.style.display = 'none';
        loginForm.reset();
    });

    // --- LÓGICA DA APLICAÇÃO ---
    
    const showApp = () => {
        authContainer.style.display = 'none';
        appContainer.style.display = 'block';
        welcomeMessage.textContent = `Olá, ${currentUser.username}!`;
        
        if (currentUser.isAdmin) {
            adminPanelBtn.style.display = 'block';
        } else {
            adminPanelBtn.style.display = 'none';
        }

        updateWeather();
        displayVehicles();
    };

    // Animação do Portão e Luz
    toggleDoorBtn.addEventListener('click', () => {
        garageDoor.classList.toggle('open');
        if (garageDoor.classList.contains('open')) {
            toggleDoorBtn.textContent = 'Fechar Portão';
            // Acende a luz quando abre
            setTimeout(() => { garageLight.style.opacity = '1'; }, 500);
            // Verifica se o alarme deve ser ativado
            if (isAlarmActive && !isAlarmTriggered) {
                triggerAlarm();
            }
        } else {
            toggleDoorBtn.textContent = 'Abrir Portão';
            // Apaga a luz quando fecha
            garageLight.style.opacity = '0';
        }
    });

    // Previsão do Tempo (API Real)
    const updateWeather = async () => {
        try {
            const response = await fetch('https://api.openweathermap.org/data/2.5/weather?q=Sao%20Paulo,BR&appid=deafa867a2d99fe9988da479d13f4ba9&units=metric&lang=pt_br');
            const data = await response.json();
            const temp = data.main.temp;
            const description = data.weather[0].description;
            weatherInfo.textContent = `${temp}°C, ${description}`;
        } catch (error) {
            console.error('Erro ao buscar previsão do tempo:', error);
            // Fallback para simulação se a API falhar
            const conditions = ['Céu Limpo', 'Parcialmente Nublado', 'Chuva Leve', 'Tempestade'];
            const randomCondition = conditions[Math.floor(Math.random() * conditions.length)];
            const randomTemp = (Math.random() * 15 + 18).toFixed(1);
            weatherInfo.textContent = `${randomTemp}°C, ${randomCondition}`;
        }
    };

    // Cadastro de Veículos
    vehicleForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const brand = document.getElementById('vehicle-brand').value;
        const model = document.getElementById('vehicle-model').value;
        const plate = document.getElementById('vehicle-plate').value;

        const formData = new FormData();
        formData.append('owner', currentUser.username);
        formData.append('brand', brand);
        formData.append('model', model);
        formData.append('plate', plate);

        const imageInput = document.getElementById('vehicle-image');
        if (imageInput.files[0]) {
            formData.append('imagem', imageInput.files[0]);
        }

        try {
            const response = await fetch(`${API_BASE}/vehicles`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            displayVehicles();
            vehicleForm.reset();
        } catch (error) {
            alert('Erro ao cadastrar veículo: ' + error.message);
        }
    });

    // Exibir veículos
    const displayVehicles = async () => {
        try {
            const vehicles = await apiRequest(`/vehicles/${currentUser.username}`);
            carArea.innerHTML = '<h4>Sua Frota:</h4>';
            if (vehicles.length === 0) {
                carArea.innerHTML += '<p>Nenhum veículo cadastrado.</p>';
            } else {
                vehicles.forEach(v => {
                    let vehicleHTML = `<p>• ${v.brand} ${v.model} | ${v.plate}`;
                    if (v.imageUrl) {
                        vehicleHTML += `<br><img src="http://localhost:3000/${v.imageUrl}" alt="Foto de ${v.model}" style="max-width: 100px; max-height: 100px; margin-top: 5px;">`;
                    }
                    vehicleHTML += '</p>';
                    carArea.innerHTML += vehicleHTML;
                });
            }
        } catch (error) {
            carArea.innerHTML = '<h4>Sua Frota:</h4><p>Erro ao carregar veículos.</p>';
        }
    };
    
    // --- LÓGICA DO PAINEL DE ADMIN ---
    
    adminPanelBtn.addEventListener('click', () => {
        adminModalOverlay.style.display = 'flex';
        displayAdminInfo();
    });

    closeAdminPanelBtn.addEventListener('click', () => {
        adminModalOverlay.style.display = 'none';
    });
    
    const displayAdminInfo = async () => {
        try {
            const userData = await apiRequest('/admin/users');
            adminUserList.innerHTML = '';

            userData.forEach(user => {
                let vehiclesHTML = 'Nenhum veículo.';
                if (user.vehicles && user.vehicles.length > 0) {
                    vehiclesHTML = '<ul>';
                    user.vehicles.forEach(v => {
                        vehiclesHTML += `<li>${v.brand} ${v.model} (Placa: ${v.plate})</li>`;
                    });
                    vehiclesHTML += '</ul>';
                }
                adminUserList.innerHTML += `
                    <div>
                        <p><strong>Usuário:</strong> ${user.username}</p>
                        <p><strong>Veículos Cadastrados:</strong></p>
                        ${vehiclesHTML}
                    </div>
                `;
            });
        } catch (error) {
            adminUserList.innerHTML = '<p>Erro ao carregar dados dos usuários.</p>';
        }
    };

    // --- LÓGICA DO SISTEMA DE ALARME ---

    // Função para ativar/desativar alarme
    toggleAlarmBtn.addEventListener('click', () => {
        isAlarmActive = !isAlarmActive;
        isAlarmTriggered = false; // Reset trigger state
        updateAlarmUI();
    });

    // Função para atualizar a interface do alarme
    const updateAlarmUI = () => {
        const alarmStatusText = document.getElementById('alarm-status-text');
        const alarmIndicator = document.getElementById('alarm-indicator');
        const alarmAlert = document.getElementById('alarm-alert');

        if (isAlarmActive) {
            toggleAlarmBtn.textContent = 'Desativar Alarme';
            alarmStatusText.textContent = 'ATIVADO';
            alarmIndicator.classList.remove('off');
            alarmIndicator.classList.add('on');
        } else {
            toggleAlarmBtn.textContent = 'Ativar Alarme';
            alarmStatusText.textContent = 'DESATIVADO';
            alarmIndicator.classList.remove('on');
            alarmIndicator.classList.add('off');
        }

        // Esconde o alerta se o alarme não estiver ativo ou não for acionado
        if (!isAlarmActive || !isAlarmTriggered) {
            alarmAlert.style.display = 'none';
        }
    };

    // Função para acionar o alarme
    const triggerAlarm = () => {
        isAlarmTriggered = true;
        const alarmAlert = document.getElementById('alarm-alert');
        alarmAlert.style.display = 'block';

        // Simula som de alarme (beep)
        playAlarmSound();

        // Auto-desativa após 10 segundos
        setTimeout(() => {
            isAlarmTriggered = false;
            updateAlarmUI();
        }, 10000);
    };

    // Função para tocar som de alarme
    const playAlarmSound = () => {
        // Cria um contexto de áudio
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.frequency.setValueAtTime(800, audioContext.currentTime); // Frequência do beep
        oscillator.type = 'square'; // Tipo de onda

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime); // Volume
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5); // Fade out

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5); // Duração do beep

        // Repete o beep a cada segundo por 5 segundos
        let beepCount = 0;
        const beepInterval = setInterval(() => {
            if (beepCount < 5 && isAlarmTriggered) {
                const newOscillator = audioContext.createOscillator();
                const newGainNode = audioContext.createGain();

                newOscillator.connect(newGainNode);
                newGainNode.connect(audioContext.destination);

                newOscillator.frequency.setValueAtTime(800, audioContext.currentTime);
                newOscillator.type = 'square';

                newGainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
                newGainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

                newOscillator.start(audioContext.currentTime);
                newOscillator.stop(audioContext.currentTime + 0.5);

                beepCount++;
            } else {
                clearInterval(beepInterval);
            }
        }, 1000);
    };

    // Inicializa a interface do alarme
    updateAlarmUI();
});
