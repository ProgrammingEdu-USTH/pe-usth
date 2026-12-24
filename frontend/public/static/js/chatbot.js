const CHATBOT_CONFIG = {
    endpoint: '/api/chatbot/message',
    statusEndpoint: '/api/chatbot/status',
    historyTurns: 10,
    maxImageBytes: 500 * 1024,
    allowedImageTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
};

let chatbotState = {
    isOpen: false,
    isSending: false,
    selectedImage: null,
    selectedImageType: null,
    messages: []
};

const chatbotElements = {
    toggleBtn: document.getElementById('chatbot-toggle'),
    window: document.getElementById('chatbot-window'),
    closeBtn: document.getElementById('chatbot-close'),
    messagesContainer: document.getElementById('chatbot-messages'),
    input: document.getElementById('chatbot-input'),
    sendBtn: document.getElementById('chatbot-send-btn'),
    imageUpload: document.getElementById('chatbot-image-upload'),
    imagePreview: document.getElementById('chatbot-image-preview'),
    previewImg: document.getElementById('chatbot-preview-img')
};

function initializeChatbot() {
    chatbotElements.toggleBtn?.addEventListener('click', toggleChatbot);
    chatbotElements.closeBtn?.addEventListener('click', toggleChatbot);
    chatbotElements.sendBtn?.addEventListener('click', sendChatbotMessage);
    chatbotElements.input?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendChatbotMessage();
        }
    });
    chatbotElements.imageUpload?.addEventListener('change', handleChatbotImageUpload);
}

function toggleChatbot() {
    chatbotState.isOpen = !chatbotState.isOpen;
    
    if (chatbotState.isOpen) {
        chatbotElements.window.classList.remove('chatbot-hidden');
        chatbotElements.toggleBtn?.classList.add('active');
        chatbotElements.input?.focus();
    } else {
        chatbotElements.window.classList.add('chatbot-hidden');
        chatbotElements.toggleBtn?.classList.remove('active');
    }
}

function handleChatbotImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (CHATBOT_CONFIG.allowedImageTypes.indexOf(file.type) === -1) {
        alert('Chỉ hỗ trợ ảnh JPG, PNG, WEBP, HEIC.');
        removeChatbotImage();
        return;
    }
    if (file.size > CHATBOT_CONFIG.maxImageBytes) {
        alert('Ảnh quá lớn, hãy dùng ảnh dưới 500KB.');
        removeChatbotImage();
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        const base64 = event.target?.result?.split(',')[1];
        if (base64) {
            chatbotState.selectedImage = base64;
            chatbotState.selectedImageType = file.type;
            displayChatbotImagePreview(event.target?.result);
        }
    };
    reader.readAsDataURL(file);
}

function displayChatbotImagePreview(src) {
    if (chatbotElements.previewImg) {
        chatbotElements.previewImg.src = src;
        chatbotElements.imagePreview?.classList.remove('chatbot-hidden');
    }
}

function removeChatbotImage() {
    chatbotState.selectedImage = null;
    chatbotState.selectedImageType = null;
    chatbotElements.imagePreview?.classList.add('chatbot-hidden');
    if (chatbotElements.imageUpload) {
        chatbotElements.imageUpload.value = '';
    }
}

async function quickChatbotAsk(text) {
    if (chatbotElements.input) {
        chatbotElements.input.value = text;
    }
    await sendChatbotMessage();
}

function generateChatbotRoadmap() {
    const topic = prompt('Chủ đề bạn quan tâm? (VD: React, Python, etc)', 'Web Development');
    if (topic && chatbotElements.input) {
        chatbotElements.input.value = `Xây dựng lộ trình học ${topic} chi tiết và thực tế trong 8 tuần.`;
        sendChatbotMessage();
    }
}

function addChatbotMessage(text, isUser = false, imageData = null) {
    const messageEl = document.createElement('div');
    messageEl.className = `chatbot-message ${isUser ? 'chatbot-message-user' : 'chatbot-message-ai'}`;
    
    if (!isUser) {
        messageEl.innerHTML = `
            <div class="chatbot-message-avatar">
                <i class="fas fa-robot"></i>
            </div>
            <div class="chatbot-message-content">
                <div class="chatbot-message-bubble">${escapeHtml(text)}</div>
            </div>
        `;
    } else {
        let contentHtml = '';
        if (imageData) {
            contentHtml = `<img src="${imageData}" style="border-radius: 8px; margin-bottom: 8px; max-width: 100%; max-height: 150px;">`;
        }
        contentHtml += `<div class="chatbot-message-bubble">${escapeHtml(text)}</div>`;
        
        messageEl.innerHTML = `
            <div class="chatbot-message-content" style="text-align: right;">
                ${contentHtml}
            </div>
            <div class="chatbot-message-avatar">
                <i class="fas fa-user"></i>
            </div>
        `;
    }
    
    chatbotElements.messagesContainer?.appendChild(messageEl);
    scrollChatbotToBottom();
}

function addChatbotTyping() {
    const messageEl = document.createElement('div');
    messageEl.className = 'chatbot-message chatbot-message-ai';
    messageEl.id = 'chatbot-typing-indicator';
    messageEl.innerHTML = `
        <div class="chatbot-message-avatar">
            <i class="fas fa-sparkles"></i>
        </div>
        <div class="chatbot-message-content">
            <div class="chatbot-message-bubble">
                <div class="chatbot-typing">
                    <div class="chatbot-typing-dot"></div>
                    <div class="chatbot-typing-dot"></div>
                    <div class="chatbot-typing-dot"></div>
                </div>
            </div>
        </div>
    `;
    
    chatbotElements.messagesContainer?.appendChild(messageEl);
    scrollChatbotToBottom();
}

function removeChatbotTyping() {
    const typing = document.getElementById('chatbot-typing-indicator');
    typing?.remove();
}

function scrollChatbotToBottom() {
    if (chatbotElements.messagesContainer) {
        setTimeout(() => {
            chatbotElements.messagesContainer.scrollTop = chatbotElements.messagesContainer.scrollHeight;
        }, 0);
    }
}

function formatChatbotMessage(text) {
    let formatted = escapeHtml(text);
    
    formatted = formatted.replace(/```([\s\S]*?)```/g, (match, code) => {
        return `<pre><code>${code.trim()}</code></pre>`;
    });
    
    formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    
    formatted = formatted.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    formatted = formatted.replace(/_([^_]+)_/g, '<em>$1</em>');
    
    formatted = formatted.replace(/\n/g, '<br>');
    
    return formatted;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function callChatbotGemini(prompt, imageBase64 = null) {
    const payload = { history: getChatbotHistory() };
    if (prompt) payload.message = prompt;
    if (imageBase64) {
        payload.image = imageBase64;
        payload.mimeType = chatbotState.selectedImageType || 'image/jpeg';
    }

    try {
        const response = await fetch(CHATBOT_CONFIG.endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
            if (response.status === 401) {
                return { ok: false, text: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục trò chuyện.' };
            }
            if (response.status === 429) {
                return { ok: false, text: 'Bạn đã hỏi khá nhiều rồi 😅 Nghỉ một chút rồi quay lại nhé.' };
            }
            const msg = window.__PE_errMsg ? window.__PE_errMsg(data?.error) : data?.error?.message;
            return { ok: false, text: msg || 'Trợ lý AI gặp sự cố. Vui lòng thử lại.' };
        }

        return { ok: true, text: data?.reply || 'Không nhận được phản hồi.' };
    } catch (error) {
        console.error('Chatbot Error:', error);
        return { ok: false, text: 'Lỗi kết nối. Vui lòng thử lại.' };
    }
}

function getChatbotHistory() {
    return chatbotState.messages.slice(-CHATBOT_CONFIG.historyTurns);
}

async function sendChatbotMessage() {
    const text = chatbotElements.input?.value?.trim();
    
    if (!text && !chatbotState.selectedImage) return;
    if (chatbotState.isSending) return;

    const imagePreview = chatbotState.selectedImage 
        ? chatbotElements.previewImg?.src 
        : null;

    addChatbotMessage(text || '(Hình ảnh)', true, imagePreview);

    const image = chatbotState.selectedImage;

    if (chatbotElements.input) {
        chatbotElements.input.value = '';
    }
    removeChatbotImage();

    chatbotState.isSending = true;
    addChatbotTyping();

    try {
        const result = await callChatbotGemini(text, image);
        
        removeChatbotTyping();
        
        if (result.ok) {
            chatbotState.messages.push({ role: 'user', text: text || '(Hình ảnh)' });
            chatbotState.messages.push({ role: 'model', text: result.text });
        }
        
        const formatted = formatChatbotMessage(result.text);
        
        const messageEl = document.createElement('div');
        messageEl.className = 'chatbot-message chatbot-message-ai';
        messageEl.innerHTML = `
            <div class="chatbot-message-avatar">
                <i class="fas fa-robot"></i>
            </div>
            <div class="chatbot-message-content">
                <div class="chatbot-message-bubble">${formatted}</div>
            </div>
        `;
        
        chatbotElements.messagesContainer?.appendChild(messageEl);
        scrollChatbotToBottom();
        
    } catch (error) {
        removeChatbotTyping();
        addChatbotMessage('Xin lỗi, đã xảy ra lỗi. Vui lòng thử lại.', false);
        console.error('Chatbot Error:', error);
    } finally {
        chatbotState.isSending = false;
        chatbotElements.input?.focus();
    }
}

async function verifyChatbotApiKey() {
    try {
        if (!localStorage.getItem('pe_access')) return;

        const res = await fetch(CHATBOT_CONFIG.statusEndpoint);
        if (!res.ok) return;
        const data = await res.json();
        if (!data?.enabled) console.warn('Trợ lý chat đang nghỉ.');
    } catch (e) {
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initializeChatbot();
    verifyChatbotApiKey();
});

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initializeChatbot();
        verifyChatbotApiKey();
    });
} else {
    initializeChatbot();
    verifyChatbotApiKey();
}
