document.addEventListener('DOMContentLoaded', () => {
    const toggleShorts = document.getElementById('toggle-shorts');
    const toggleCards = document.getElementById('toggle-cards');
    const shortsTitle = document.getElementById('shorts-status-text');
    const cardsTitle = document.getElementById('cards-status-text');
    const statusBadge = document.querySelector('.status-badge');

    chrome.storage.local.get(['shortsBlocked', 'hideCards'], (result) => {
        const isShortsBlocked = result.shortsBlocked !== undefined ? result.shortsBlocked : true;
        const isCardsHidden = result.hideCards !== undefined ? result.hideCards : true;

        toggleShorts.checked = isShortsBlocked;
        toggleCards.checked = isCardsHidden;

        updateTitleStyle(shortsTitle, isShortsBlocked);
        updateTitleStyle(cardsTitle, isCardsHidden);
        updateGlobalStatus(isShortsBlocked, isCardsHidden);
    });

    toggleShorts.addEventListener('change', () => {
        const isBlocked = toggleShorts.checked;
        chrome.storage.local.set({ shortsBlocked: isBlocked }, () => {
            updateTitleStyle(shortsTitle, isBlocked);
            updateGlobalStatus(isBlocked, toggleCards.checked);
        });
    });

    toggleCards.addEventListener('change', () => {
        const isHidden = toggleCards.checked;
        chrome.storage.local.set({ hideCards: isHidden }, () => {
            updateTitleStyle(cardsTitle, isHidden);
            updateGlobalStatus(toggleShorts.checked, isHidden);
        });
    });

    function updateTitleStyle(element, isActive) {
        if (isActive) {
            element.classList.remove('disabled');
        } else {
            element.classList.add('disabled');
        }
    }

    function updateGlobalStatus(shorts, cards) {
        if (!shorts && !cards) {
            statusBadge.textContent = 'Pasif';
            statusBadge.style.color = '#ef4444';
            statusBadge.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
            statusBadge.style.borderColor = 'rgba(239, 68, 68, 0.2)';
        } else {
            statusBadge.textContent = 'Aktif';
            statusBadge.style.color = '#10b981';
            statusBadge.style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
            statusBadge.style.borderColor = 'rgba(16, 185, 129, 0.2)';
        }
    }
});
