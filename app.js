// App State
let state = {
    currentSheet: 'Dashboard',
    data: {} // This will be populated from data.js
};

// Initialize
function init() {
    if (typeof initialXipisData !== 'undefined') {
        const storedData = localStorage.getItem('xipis_app_data');
        state.data = storedData ? JSON.parse(storedData) : initialXipisData;
    } else {
        console.error('Data not loaded. Please ensure data.js is correctly linked.');
    }
    
    renderSidebar();
    renderSheet('Dashboard');
}

// Sidebar Rendering
function renderSidebar() {
    const nav = document.getElementById('sidebar-nav');
    nav.innerHTML = '';
    
    // Core views
    const coreViews = [
        { id: 'Dashboard', icon: 'layout-dashboard', label: 'Panel Control' },
        { id: 'Costos-Precios', icon: 'dollar-sign', label: 'Costos-Precios' },
        { id: 'ProduccionDiaria', icon: 'conveyor-belt', label: 'Producción' },
        { id: 'VtasDiarias', icon: 'shopping-cart', label: 'Ventas Diarias' }
    ];
    
    let html = '<ul>';
    coreViews.forEach(view => {
        html += `<li><a href="#" class="${state.currentSheet === view.id ? 'active' : ''}" onclick="switchSheet('${view.id}')"><i data-lucide="${view.icon}"></i> <span>${view.label}</span></a></li>`;
    });
    
    html += '<li style="margin-top: 20px; color: var(--text-secondary); padding-left: 1rem; font-size: 0.7rem; text-transform: uppercase;">Todos los Libros</li>';
    
    Object.keys(state.data).forEach(sheetName => {
        if (!coreViews.find(v => v.id === sheetName)) {
            html += `<li><a href="#" class="${state.currentSheet === sheetName ? 'active' : ''}" onclick="switchSheet('${sheetName}')"><i data-lucide="file-text"></i> <span>${sheetName}</span></a></li>`;
        }
    });
    
    html += '</ul>';
    nav.innerHTML = html;
    lucide.createIcons();
}

// Sheet Switching
function switchSheet(name) {
    state.currentSheet = name;
    document.getElementById('view-title').textContent = name;
    renderSidebar();
    renderSheet(name);
}

// Content Rendering
function renderSheet(sheetName) {
    const content = document.getElementById('content-area');
    content.innerHTML = '';
    
    if (sheetName === 'Dashboard') {
        renderDashboard();
        return;
    }
    
    const sheetData = state.data[sheetName];
    if (!sheetData) {
        content.innerHTML = '<p>No hay datos para esta sección.</p>';
        return;
    }

    // Special handling for VtasDiarias total box
    if (sheetName === 'VtasDiarias') {
        const totalValue = calculateVtasTotal();
        content.innerHTML += `
            <div class="card animate-in" style="margin-bottom: 20px; background: rgba(230, 126, 34, 0.1); border-color: var(--accent-color);">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <span class="label" style="color: var(--accent-color); font-weight: 700;">VENTA TOTAL REGISTRADA</span>
                        <h2 style="font-size: 2.5rem; margin: 0;">$${totalValue.toLocaleString('es-MX', {minimumFractionDigits: 2})}</h2>
                    </div>
                    <i data-lucide="trending-up" style="width: 48px; height: 48px; color: var(--accent-color);"></i>
                </div>
            </div>
        `;
    }
    
    let html = `
        <div class="card animate-in" style="overflow-x: auto; max-height: 70vh;">
            <table class="data-table">
                <tbody>
    `;
    
    sheetData.forEach((row, rowIndex) => {
        // Limit VtasDiarias to 5 columns as requested
        const maxCols = sheetName === 'VtasDiarias' ? 5 : row.length;
        
        html += '<tr>';
        for (let colIndex = 0; colIndex < maxCols; colIndex++) {
            const cell = row[colIndex] || '';
            const isHeader = rowIndex === 0;
            const tag = isHeader ? 'th' : 'td';
            
            let inputHtml = '';
            
            if (isHeader) {
                inputHtml = `<span>${cell}</span>`;
            } else if (sheetName === 'VtasDiarias') {
                // Specialized inputs for VtasDiarias
                switch(colIndex) {
                    case 0: // Fecha
                        inputHtml = `<input type="date" value="${formatDateForInput(cell)}" onchange="updateCell('${sheetName}', ${rowIndex}, ${colIndex}, this.value)">`;
                        break;
                    case 1: // Vendedor
                        const options = ["EALM", "KRN", "MOSTRADOR", "VENDEDOR"];
                        inputHtml = `<select onchange="updateCell('${sheetName}', ${rowIndex}, ${colIndex}, this.value)">
                            <option value="">Seleccionar...</option>
                            ${options.map(opt => `<option value="${opt}" ${cell.trim() === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                        </select>`;
                        break;
                    case 2: // Efectivo
                    case 3: // Tarjeta
                        inputHtml = `<input type="number" step="0.01" value="${parseCurrency(cell)}" onchange="handleVentaChange(${rowIndex}, ${colIndex}, this.value)" placeholder="$0.00">`;
                        break;
                    case 4: // Total (Auto)
                        const rowTotal = parseCurrency(row[2]) + parseCurrency(row[3]);
                        inputHtml = `<input type="text" value="$${rowTotal.toLocaleString('es-MX', {minimumFractionDigits: 2})}" readonly style="font-weight: 700; color: var(--accent-color);">`;
                        break;
                    default:
                        inputHtml = `<input type="text" value="${cell}" onchange="updateCell('${sheetName}', ${rowIndex}, ${colIndex}, this.value)">`;
                }
            } else {
                inputHtml = `<input type="text" value="${cell}" onchange="updateCell('${sheetName}', ${rowIndex}, ${colIndex}, this.value)">`;
            }
            
            html += `<${tag}>${inputHtml}</${tag}>`;
        }
        html += '</tr>';
    });
    
    html += `
                </tbody>
            </table>
        </div>
    `;
    
    content.innerHTML += html;
    if (window.lucide) lucide.createIcons();
}

function calculateVtasTotal() {
    const data = state.data['VtasDiarias'];
    if (!data || data.length < 2) return 0;
    
    let total = 0;
    // Iterate rows excluding header
    for (let i = 1; i < data.length; i++) {
        const row = data[i];
        if (row[0] === 'Total') continue; // Skip final total row if it exists
        
        // Sum Efectivo (col 2) and Tarjeta (col 3)
        const efectivo = parseCurrency(row[2]);
        const tarjeta = parseCurrency(row[3]);
        total += efectivo + tarjeta;
    }
    return total;
}

function parseCurrency(val) {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    // Remove $, commas, and spaces
    const clean = val.toString().replace(/[$,\s]/g, '');
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : num;
}

function formatDateForInput(dateStr) {
    if (!dateStr) return '';
    // Handle Excel dates like "12/abr/2026"
    const months = { 'ene': '01', 'feb': '02', 'mar': '03', 'abr': '04', 'may': '05', 'jun': '06', 'jul': '07', 'ago': '08', 'sep': '09', 'oct': '10', 'nov': '11', 'dic': '12' };
    const parts = dateStr.toLowerCase().split('/');
    if (parts.length === 3) {
        const d = parts[0].padStart(2, '0');
        const m = months[parts[1]] || '01';
        const y = parts[2];
        return `${y}-${m}-${d}`;
    }
    // Try ISO
    try {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    } catch(e) {}
    return '';
}

function handleVentaChange(rowIndex, colIndex, value) {
    const sheetName = 'VtasDiarias';
    // Update the changed cell
    state.data[sheetName][rowIndex][colIndex] = value;
    
    // Auto-calculate Total (col 4)
    const row = state.data[sheetName][rowIndex];
    const total = parseCurrency(row[2]) + parseCurrency(row[3]);
    state.data[sheetName][rowIndex][4] = total.toFixed(2);
    
    saveToLocal();
    renderSheet(sheetName);
}

function renderDashboard() {
    const content = document.getElementById('content-area');
    // Calculate some real data from state.data
    const totalVentas = state.data['VtasDiarias'] ? state.data['VtasDiarias'].slice(-1)[0][4] : '$0.00';
    
    content.innerHTML = `
        <div class="grid animate-in">
            <div class="card stat-card">
                <span class="label">Total Histórico Ventas</span>
                <span class="value">${totalVentas}</span>
                <span class="trend up"><i data-lucide="trending-up"></i> Datos sincronizados</span>
            </div>
            <div class="card stat-card">
                <span class="label">Libros Registrados</span>
                <span class="value">${Object.keys(state.data).length}</span>
                <span class="trend"><i data-lucide="book"></i> Excel Parity</span>
            </div>
            <div class="card stat-card">
                <span class="label">Estado del Sistema</span>
                <span class="value" style="color: var(--success);">Online</span>
                <span class="trend"><i data-lucide="check-circle"></i> Local Storage Activo</span>
            </div>
        </div>

        <div class="grid animate-in">
            <div class="card">
                <h3>Resumen de Costos</h3>
                <div style="margin-top: 1rem;">
                    <p style="color: var(--text-secondary);">Accede a la pestaña <b>Costos-Precios</b> para ver el desglose detallado de cada ingrediente y receta.</p>
                </div>
            </div>
            <div class="card">
                <h3>Acciones del Sistema</h3>
                <div style="display: flex; flex-direction: column; gap: 1rem; margin-top: 1.5rem;">
                    <button class="btn btn-primary" onclick="switchSheet('ProduccionDiaria')"><i data-lucide="plus"></i> Nueva Producción</button>
                    <button class="btn" style="background: var(--glass-bg); color: white;" onclick="switchSheet('VtasDiarias')"><i data-lucide="shopping-cart"></i> Ver Ventas</button>
                </div>
            </div>
        </div>
    `;
    lucide.createIcons();
}

// Data Management
function updateCell(sheetName, rowIndex, colIndex, value) {
    state.data[sheetName][rowIndex][colIndex] = value;
    saveToLocal();
    // Re-render to update dynamic totals (like in VtasDiarias)
    renderSheet(sheetName);
}

function addRow() {
    const sheetName = state.currentSheet;
    if (sheetName === 'Dashboard') return;
    
    const columns = state.data[sheetName][0].length;
    const newRow = new Array(columns).fill('');
    state.data[sheetName].push(newRow);
    renderSheet(sheetName);
    saveToLocal();
}

function saveToLocal() {
    localStorage.setItem('xipis_app_data', JSON.stringify(state.data));
    console.log('Datos guardados en LocalStorage');
}

function saveCurrentSheet() {
    saveToLocal();
    alert('Cambios guardados exitosamente en tu navegador.');
}

function resetData() {
    if (confirm('¿Estás seguro de que quieres resetear todos los datos? Se volverá a la versión original del Excel.')) {
        localStorage.removeItem('xipis_app_data');
        location.reload();
    }
}

function exportData() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state.data));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "xipis_backup.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
}

// Start
window.onload = init;
