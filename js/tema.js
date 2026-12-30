/* Sayfa çizilmeden çalışır ki koyu temada beyaz parlama olmasın. */
try { if (localStorage.getItem('tema') === 'koyu') document.documentElement.dataset.tema = 'koyu'; } catch { /* kayıt kapalı */ }
