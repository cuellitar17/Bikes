if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

let ordenes = JSON.parse(localStorage.getItem('bikes_ordenes_v2')) || [];
let clientesGuardados = JSON.parse(localStorage.getItem('bikes_clientes_v2')) || [];
let gastos = JSON.parse(localStorage.getItem('bikes_gastos_v2')) || [];

let tabActiva = 'Activas';
let filtroTexto = '';
let ordenActivaId = null;

// KPIs
const kpiCobrado = document.getElementById('kpi-cobrado');
const kpiPorCobrar = document.getElementById('kpi-por-cobrar');
const kpiGastos = document.getElementById('kpi-gastos');
const kpiLibre = document.getElementById('kpi-libre');
const btnNuevoGasto = document.getElementById('btn-nuevo-gasto');

// Vistas
const vistaPanel = document.getElementById('vista-panel');
const vistaNueva = document.getElementById('vista-nueva');
const vistaDetalle = document.getElementById('vista-detalle');

// Panel
const inputBuscar = document.getElementById('input-buscar');
const btnLimpiarBusqueda = document.getElementById('btn-limpiar-busqueda');
const tabsEstado = document.getElementById('tabs-estado');
const listaOrdenesUI = document.getElementById('lista-ordenes');
const listaClientesUI = document.getElementById('lista-clientes');
const listaGastosUI = document.getElementById('lista-gastos');
const btnNuevaOrden = document.getElementById('btn-nueva-orden');

// Nueva Orden
const formOrden = document.getElementById('form-orden');
const btnCancelarNueva = document.getElementById('btn-cancelar-nueva');
const inputPlaca = document.getElementById('placa');
const inputCliente = document.getElementById('cliente');
const boxSugerencia = document.getElementById('box-sugerencia');

// Detalle
const btnVolverPanel = document.getElementById('btn-volver-panel');
const btnEliminarOrden = document.getElementById('btn-eliminar-orden');
const infoCabeceraOrden = document.getElementById('info-cabecera-orden');
const btnWspIngreso = document.getElementById('btn-wsp-ingreso');
const selectorEstados = document.getElementById('selector-estados');
const formItemCosto = document.getElementById('form-item-costo');
const listaItemsCosto = document.getElementById('lista-items-costo');
const subtotalPagadoUI = document.getElementById('subtotal-pagado');
const subtotalDebeUI = document.getElementById('subtotal-debe');
const totalOrdenUI = document.getElementById('total-orden');
const btnWspEntrega = document.getElementById('btn-wsp-entrega');

function formatoPesos(num) {
  return '$' + Number(num || 0).toLocaleString('es-CO');
}

function guardarYCalcular() {
  localStorage.setItem('bikes_ordenes_v2', JSON.stringify(ordenes));
  localStorage.setItem('bikes_clientes_v2', JSON.stringify(clientesGuardados));
  localStorage.setItem('bikes_gastos_v2', JSON.stringify(gastos));

  let totalCobrado = 0;
  let totalPorCobrar = 0;
  let manoObraCobrada = 0;

  ordenes.forEach(o => {
    o.items.forEach(it => {
      const val = Number(it.valor);
      if (it.pagado) {
        totalCobrado += val;
        if (it.origen === 'Mano de Obra') {
          manoObraCobrada += val;
        }
      } else {
        totalPorCobrar += val;
      }
    });
  });

  const totalGastos = gastos.reduce((acc, g) => acc + Number(g.valor), 0);
  const gananciaLibre = manoObraCobrada - totalGastos;

  kpiCobrado.textContent = formatoPesos(totalCobrado);
  kpiPorCobrar.textContent = formatoPesos(totalPorCobrar);
  kpiGastos.textContent = formatoPesos(totalGastos);
  kpiLibre.textContent = formatoPesos(gananciaLibre);
}

function mostrarVista(vista) {
  vistaPanel.classList.add('oculto');
  vistaNueva.classList.add('oculto');
  vistaDetalle.classList.add('oculto');
  vista.classList.remove('oculto');
  window.scrollTo(0, 0);
}

// Registrar Gasto
btnNuevoGasto.addEventListener('click', () => {
  const desc = prompt('¿En qué gastaste? (Ej: Herramienta, insumos, almuerzo):');
  if (!desc || !desc.trim()) return;
  const valStr = prompt('¿Cuánto costó? (Solo números, ej: 20000):');
  const valor = parseFloat(valStr);
  if (isNaN(valor) || valor <= 0) return;

  const hoy = new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
  gastos.unshift({ id: Date.now(), desc: desc.trim(), valor, fecha: hoy });
  renderizarPanel();
});

// Autocompletar cliente frecuente al escribir placa o nombre
function buscarSugerenciaCliente(texto) {
  const q = texto.trim().toLowerCase();
  if (q.length < 2) {
    boxSugerencia.classList.add('oculto');
    return;
  }

  const encontrado = clientesGuardados.find(c =>
    c.placa.toLowerCase().includes(q) || c.cliente.toLowerCase().includes(q)
  );

  if (encontrado) {
    boxSugerencia.classList.remove('oculto');
    boxSugerencia.innerHTML = `
      <span>Cliente: <strong>${encontrado.cliente}</strong> (${encontrado.placa} - ${encontrado.modelo})</span>
      <button type="button" class="btn-usar-sug" onclick="rellenarCliente('${encontrado.placa}')">Usar</button>
    `;
  } else {
    boxSugerencia.classList.add('oculto');
  }
}

inputPlaca.addEventListener('input', (e) => buscarSugerenciaCliente(e.target.value));
inputCliente.addEventListener('input', (e) => buscarSugerenciaCliente(e.target.value));

window.rellenarCliente = (placa) => {
  const c = clientesGuardados.find(x => x.placa === placa);
  if (!c) return;
  document.getElementById('placa').value = c.placa;
  document.getElementById('cilindraje').value = c.cilindraje;
  document.getElementById('modelo').value = c.modelo;
  document.getElementById('cliente').value = c.cliente;
  document.getElementById('telefono').value = c.telefono;
  boxSugerencia.classList.add('oculto');
};

function renderizarPanel() {
  guardarYCalcular();
  listaOrdenesUI.classList.add('oculto');
  listaClientesUI.classList.add('oculto');
  listaGastosUI.classList.add('oculto');

  if (tabActiva === 'Gastos') {
    listaGastosUI.classList.remove('oculto');
    renderizarGastos();
    return;
  }

  if (tabActiva === 'Clientes') {
    listaClientesUI.classList.remove('oculto');
    renderizarClientes();
    return;
  }

  listaOrdenesUI.classList.remove('oculto');
  listaOrdenesUI.innerHTML = '';

  const filtradas = ordenes.filter(o => {
    const debe = o.items.filter(it => !it.pagado).reduce((acc, it) => acc + Number(it.valor), 0);

    if (tabActiva === 'Activas' && o.estado === 'Entregada') return false;
    if (tabActiva === 'PorCobrar' && debe === 0) return false;
    if (tabActiva === 'Entregada' && o.estado !== 'Entregada') return false;

    if (filtroTexto) {
      const busq = `${o.placa} ${o.modelo} ${o.cliente}`.toLowerCase();
      if (!busq.includes(filtroTexto)) return false;
    }
    return true;
  });

  if (filtradas.length === 0) {
    listaOrdenesUI.innerHTML = `<li class="vacio-msg">No hay motos en esta sección.</li>`;
    return;
  }

  filtradas.forEach(orden => {
    const debe = orden.items.filter(it => !it.pagado).reduce((acc, it) => acc + Number(it.valor), 0);
    const total = orden.items.reduce((acc, it) => acc + Number(it.valor), 0);
    const claseEstado = orden.estado === 'Lista' ? 'lista' : (orden.estado === 'Entregada' ? 'entregada' : '');

    const badgePago = (total > 0 && debe === 0)
      ? `<span class="tag-pago pagado">TODO PAGO</span>`
      : `<span class="tag-pago debe">DEBE: ${formatoPesos(debe)}</span>`;

    const li = document.createElement('li');
    li.className = `card-moto ${claseEstado}`;
    li.onclick = () => abrirDetalle(orden.id);

    li.innerHTML = `
      <div class="card-top">
        <span class="placa-badge">${orden.placa}</span>
        ${badgePago}
      </div>
      <div class="moto-titulo">${orden.modelo} <small style="color:#aaa;">(${orden.cilindraje})</small></div>
      <div class="moto-sub">👤 ${orden.cliente} • Estado: <strong>${orden.estado}</strong></div>
      <div class="card-bottom">
        <span style="color:#888;">${orden.fecha}</span>
        <span>Total: <strong>${formatoPesos(total)}</strong></span>
      </div>
    `;
    listaOrdenesUI.appendChild(li);
  });
}

function renderizarClientes() {
  listaClientesUI.innerHTML = '';
  if (clientesGuardados.length === 0) {
    listaClientesUI.innerHTML = `<li class="vacio-msg">Aún no hay clientes guardados. Se guardan solos al ingresar una moto.</li>`;
    return;
  }

  clientesGuardados.forEach((c, idx) => {
    const li = document.createElement('li');
    li.className = 'item-cliente';
    li.innerHTML = `
      <div>
        <strong>${c.cliente}</strong> • <span class="placa-badge">${c.placa}</span>
        <div class="moto-sub">${c.modelo} (${c.cilindraje}) • 📱 ${c.telefono}</div>
      </div>
      <button class="btn-quitar-item" onclick="borrarCliente(${idx})">✕</button>
    `;
    listaClientesUI.appendChild(li);
  });
}

window.borrarCliente = (idx) => {
  if (confirm('¿Eliminar este cliente del directorio?')) {
    clientesGuardados.splice(idx, 1);
    renderizarPanel();
  }
};

function renderizarGastos() {
  listaGastosUI.innerHTML = '';
  if (gastos.length === 0) {
    listaGastosUI.innerHTML = `<li class="vacio-msg">No hay gastos registrados.</li>`;
    return;
  }

  gastos.forEach((g, idx) => {
    const li = document.createElement('li');
    li.className = 'item-gasto';
    li.innerHTML = `
      <div>
        <strong>${g.desc}</strong>
        <div style="font-size:0.78rem; color:#888;">${g.fecha}</div>
      </div>
      <div>
        <strong class="naranja">-${formatoPesos(g.valor)}</strong>
        <button class="btn-quitar-item" onclick="borrarGasto(${idx})">✕</button>
      </div>
    `;
    listaGastosUI.appendChild(li);
  });
}

window.borrarGasto = (idx) => {
  if (confirm('¿Eliminar este gasto?')) {
    gastos.splice(idx, 1);
    renderizarPanel();
  }
};

tabsEstado.addEventListener('click', (e) => {
  if (!e.target.classList.contains('tab-btn')) return;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('activo'));
  e.target.classList.add('activo');
  tabActiva = e.target.dataset.estado;
  renderizarPanel();
});

inputBuscar.addEventListener('input', (e) => {
  filtroTexto = e.target.value.trim().toLowerCase();
  btnLimpiarBusqueda.classList.toggle('oculto', !filtroTexto);
  renderizarPanel();
});

btnLimpiarBusqueda.addEventListener('click', () => {
  inputBuscar.value = '';
  filtroTexto = '';
  btnLimpiarBusqueda.classList.add('oculto');
  renderizarPanel();
});

btnNuevaOrden.addEventListener('click', () => {
  formOrden.reset();
  boxSugerencia.classList.add('oculto');
  mostrarVista(vistaNueva);
});

btnCancelarNueva.addEventListener('click', () => mostrarVista(vistaPanel));

formOrden.addEventListener('submit', (e) => {
  e.preventDefault();
  const fechaStr = new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  const placa = document.getElementById('placa').value.trim().toUpperCase();
  const cilindraje = document.getElementById('cilindraje').value.trim();
  const modelo = document.getElementById('modelo').value.trim();
  const cliente = document.getElementById('cliente').value.trim();
  const telefono = document.getElementById('telefono').value.trim();
  const tieneRayones = document.getElementById('tiene-rayones').value;
  const detRayones = document.getElementById('detalle-rayones').value.trim();
  const rayonesCompleto = detRayones ? `${tieneRayones} (${detRayones})` : tieneRayones;
  const diagnostico = document.getElementById('diagnostico').value.trim();

  const idxCliente = clientesGuardados.findIndex(c => c.placa === placa);
  const datosCliente = { placa, cilindraje, modelo, cliente, telefono };
  if (idxCliente >= 0) {
    clientesGuardados[idxCliente] = datosCliente;
  } else {
    clientesGuardados.unshift(datosCliente);
  }

  const nueva = {
    id: Date.now(),
    placa,
    cilindraje,
    modelo,
    cliente,
    telefono,
    rayones: rayonesCompleto,
    diagnostico,
    fecha: fechaStr,
    estado: 'En Proceso',
    items: new Array()
  };

  ordenes.unshift(nueva);
  renderizarPanel();
  abrirDetalle(nueva.id);
});

function abrirDetalle(id) {
  ordenActivaId = id;
  renderizarDetalle();
  mostrarVista(vistaDetalle);
}

function renderizarDetalle() {
  const orden = ordenes.find(o => o.id === ordenActivaId);
  if (!orden) return;

  infoCabeceraOrden.innerHTML =
    '<div class="card-top">' +
      '<span class="placa-badge">' + orden.placa + '</span>' +
      '<span style="color:#888; font-size:0.82rem;">' + orden.fecha + '</span>' +
    '</div>' +
    '<h2 style="margin:6px 0 4px 0; font-size:1.15rem;">' + orden.modelo + ' (' + orden.cilindraje + ')</h2>' +
    '<p style="color:#bbb; font-size:0.88rem;">👤 <strong>' + orden.cliente + '</strong> • 📱 ' + orden.telefono + '</p>' +
    '<p style="color:#ff7043; font-size:0.85rem; margin-top:6px;">🔍 <strong>Estado físico:</strong> ' + orden.rayones + '</p>' +
    '<p style="color:#ddd; font-size:0.88rem; margin-top:8px; background:#111; padding:8px; border-radius:6px;">' +
      '<strong>Causa / Trabajo:</strong><br>' + orden.diagnostico +
    '</p>';

  selectorEstados.querySelectorAll('button').forEach(btn => {
    btn.classList.toggle('activo', btn.dataset.val === orden.estado);
  });

  listaItemsCosto.innerHTML = '';
  let pagado = 0;
  let debe = 0;

  orden.items.forEach((it, idx) => {
    const val = Number(it.valor);
    if (it.pagado) pagado += val;
    else debe += val;

    const li = document.createElement('li');
    li.className = it.pagado ? 'item-pagado' : 'item-nopago';
    li.innerHTML =
      '<div>' +
        '<span>' + it.desc + '</span>' +
        '<span class="tag-tipo-item">' + it.origen + '</span>' +
      '</div>' +
      '<div class="acciones-item-costo">' +
        '<strong>' + formatoPesos(val) + '</strong>' +
        '<button type="button" class="btn-estado-item ' + (it.pagado ? 'si' : 'no') + '" onclick="alternarPagoItem(' + idx + ')">' +
          (it.pagado ? 'PAGO' : 'NO PAGO') +
        '</button>' +
        '<button type="button" class="btn-quitar-item" onclick="quitarItem(' + idx + ')">✕</button>' +
      '</div>';
    listaItemsCosto.appendChild(li);
  });

  subtotalPagadoUI.textContent = formatoPesos(pagado);
  subtotalDebeUI.textContent = formatoPesos(debe);
  totalOrdenUI.textContent = formatoPesos(pagado + debe);
}

selectorEstados.addEventListener('click', (e) => {
  if (e.target.tagName !== 'BUTTON') return;
  const orden = ordenes.find(o => o.id === ordenActivaId);
  if (!orden) return;

  orden.estado = e.target.dataset.val;
  guardarYCalcular();
  renderizarDetalle();
});

formItemCosto.addEventListener('submit', (e) => {
  e.preventDefault();
  const orden = ordenes.find(o => o.id === ordenActivaId);
  if (!orden) return;

  const desc = document.getElementById('item-desc').value.trim();
  const origen = document.getElementById('item-origen').value;
  const valor = parseFloat(document.getElementById('item-valor').value);
  const pagado = document.getElementById('item-pagado').value === 'true';

  if (!desc || isNaN(valor)) return;

  orden.items.push({ desc, origen, valor, pagado });
  formItemCosto.reset();
  guardarYCalcular();
  renderizarDetalle();
});

window.alternarPagoItem = (idx) => {
  const orden = ordenes.find(o => o.id === ordenActivaId);
  if (!orden) return;
  orden.items[idx].pagado = !orden.items[idx].pagado;
  guardarYCalcular();
  renderizarDetalle();
};

window.quitarItem = (idx) => {
  const orden = ordenes.find(o => o.id === ordenActivaId);
  if (!orden) return;
  orden.items.splice(idx, 1);
  guardarYCalcular();
  renderizarDetalle();
};

btnWspIngreso.addEventListener('click', () => {
  const orden = ordenes.find(o => o.id === ordenActivaId);
  if (!orden) return;

  const mensaje = `Hola *${orden.cliente}*, te saludamos de *BIKES* 🏍️.\n\nConfirmamos el ingreso de tu motocicleta a nuestro taller con los siguientes datos:\n\n• *Moto:* ${orden.modelo} (${orden.cilindraje})\n• *Placa:* ${orden.placa}\n• *Estado visual / Rayones:* ${orden.rayones}\n• *Causa / Diagnóstico inicial:* ${orden.diagnostico}\n\nTe estaremos informando apenas avancemos con la revisión. ¡Gracias por confiar en nosotros!`;

  enviarWhatsApp(orden.telefono, mensaje);
});

btnWspEntrega.addEventListener('click', () => {
  const orden = ordenes.find(o => o.id === ordenActivaId);
  if (!orden) return;

  let pagado = 0;
  let debe = 0;
  let listaDetalle = '';

  if (orden.items.length > 0) {
    listaDetalle = orden.items.map(it => {
      const val = Number(it.valor);
      if (it.pagado) pagado += val;
      else debe += val;

      const estadoPagoTxt = it.pagado ? 'PAGO ✅' : 'NO PAGO ❌';
      const notaCliente = it.origen === 'Repuesto Cliente' ? ' *(Traído por cliente)*' : '';
      return `• ${it.desc}${notaCliente}: *${formatoPesos(val)}* — [${estadoPagoTxt}]`;
    }).join('\n');
  } else {
    listaDetalle = '• Revisión general según diagnóstico.';
  }

  const mensaje = `Hola *${orden.cliente}*, te escribimos de *BIKES* 🏍️ para informarte que los trabajos en tu *${orden.modelo}* (Placa: *${orden.placa}*) ya han finalizado (Estado: *${orden.estado}*).\n\n*Detalle de repuestos y mano de obra:*\n${listaDetalle}\n\n*Resumen de cuenta:*\n• Valor ya pagado: ${formatoPesos(pagado)}\n• *SALDO PENDIENTE POR PAGAR: ${formatoPesos(debe)}*\n\n_Nota importante: Para realizar la entrega de la motocicleta es indispensable haber cancelado en su totalidad los repuestos y la mano de obra pendientes. ¡Muchas gracias por tu comprensión y por preferir a BIKES!_ 🤝`;

  enviarWhatsApp(orden.telefono, mensaje);
});

function enviarWhatsApp(telefono, texto) {
  const telLimpio = telefono ? telefono.replace(/\D/g, '') : '';
  const baseWsp = 'https:' + '//' + 'https://whatsapp.com';
  const url = telLimpio
    ? baseWsp + '?phone=57' + telLimpio + '&text=' + encodeURIComponent(texto)
    : baseWsp + '?text=' + encodeURIComponent(texto);
  window.open(url, '_blank');
}

btnVolverPanel.addEventListener('click', () => {
  renderizarPanel();
  mostrarVista(vistaPanel);
});

btnEliminarOrden.addEventListener('click', () => {
  if (confirm('¿Seguro que deseas borrar esta orden del taller?')) {
    ordenes = ordenes.filter(o => o.id !== ordenActivaId);
    renderizarPanel();
    mostrarVista(vistaPanel);
  }
});

renderizarPanel();
