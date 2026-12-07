// ============================================================
// CONFIGURACION
// Mientras pruebas en tu PC:  'http://localhost:3000'
// Cuando publiques el bot:    'https://tu-dominio-o-subdominio-del-bot.com'
// (sin barra "/" al final)
// ============================================================
const API_BASE = 'http://localhost:3000';
const API_URL = `${API_BASE}/contacto`;
const PRECIO_URL = `${API_BASE}/precio`;
const PRECIO_HUEVO_URL = `${API_BASE}/preciohuevo`;
 
// ============================================================
// UBICACION: pega aquí el link de Google Maps de tu negocio.
// Se usa en el minimapa, en el botón "Cómo llegar" y en el pie
// de página, de todas las páginas. Si lo dejas vacío, se abre
// Google Maps en las coordenadas de abajo (sin mostrar la dirección).
// ============================================================
const MAPS_LINK = '';
const COORDENADAS = '-12.463718,-76.753539';   // las mismas del minimapa
 
document.addEventListener('DOMContentLoaded', () => {
  // ----------------------------------------------------------
  // Enlaces a Google Maps
  // ----------------------------------------------------------
  const destinoMapa = MAPS_LINK.trim() ||
    'https://www.google.com/maps/search/?api=1&query=' + COORDENADAS;
  document.querySelectorAll('[data-maps-link]').forEach((enlace) => {
    enlace.href = destinoMapa;
  });
 
  // ----------------------------------------------------------
  // Precio mayorista: se pide al bot. Si no responde a tiempo,
  // se usa el valor de respaldo que ya viene escrito en el HTML
  // (atributo data-target de #price-counter).
  // ----------------------------------------------------------
  const priceElement = document.getElementById('price-counter');
 
  function animarPrecio(elemento, targetPrice) {
    const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 
    if (reducirMovimiento) {
      elemento.textContent = targetPrice.toFixed(2);
      return;
    }
 
    const steps = 60;
    const stepTime = 1300 / steps; // 1.3 segundos en total
    let currentStep = 0;
 
    const timer = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;
      const easeOutQuad = progress * (2 - progress);
      elemento.textContent = (targetPrice * easeOutQuad).toFixed(2);
 
      if (currentStep >= steps) {
        elemento.textContent = targetPrice.toFixed(2);
        clearInterval(timer);
      }
    }, stepTime);
  }
 
  function mostrarFecha(idContenedor, idTime, fechaISO) {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor || !fechaISO) return;
    // fechaISO viene como "AAAA-MM-DD"
    const [anio, mes, dia] = fechaISO.split('-').map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const dias = Math.round((hoy - fecha) / 86400000);
 
    const conAnio = dias !== 0 && dias !== 1;
    const texto = new Intl.DateTimeFormat('es-PE', {
      day: 'numeric', month: 'long', ...(conAnio ? { year: 'numeric' } : {}),
    }).format(fecha);
 
    const etiqueta = dias === 0 ? 'Precio actualizado hoy, '
                   : dias === 1 ? 'Precio actualizado ayer, '
                   : 'Precio actualizado el ';
 
    const marca = document.createElement('time');
    marca.id = idTime;
    marca.setAttribute('datetime', fechaISO);
    marca.textContent = texto;
    contenedor.textContent = etiqueta;
    contenedor.appendChild(marca);
  }
 
  if (priceElement) {
    const precioRespaldo = parseFloat(priceElement.getAttribute('data-target'));
 
    // Controla cuanto se espera al bot antes de usar el respaldo
    const controlador = new AbortController();
    const limiteEspera = setTimeout(() => controlador.abort(), 4000);
 
    fetch(PRECIO_URL, { signal: controlador.signal })
      .then((r) => r.json())
      .then((datos) => {
        clearTimeout(limiteEspera);
        if (datos && datos.ok && datos.precio > 0) {
          animarPrecio(priceElement, datos.precio);
          mostrarFecha('price-updated-text', 'price-updated', datos.fecha);
        } else {
          animarPrecio(priceElement, precioRespaldo);
        }
      })
      .catch(() => {
        clearTimeout(limiteEspera);
        // El bot no respondió a tiempo: se muestra el precio de respaldo.
        animarPrecio(priceElement, precioRespaldo);
      });
  }
 
  // ----------------------------------------------------------
  // Precio del huevo (pagina Productos). Funciona como el del pollo,
  // pero sin precio de respaldo: si el bot no responde o todavia no
  // hay precio cargado, se muestra "--.--" y "Consulta el precio de hoy".
  // ----------------------------------------------------------
  const eggElement = document.getElementById('egg-price-counter');

  if (eggElement) {
    const sinPrecioHuevo = () => {
      eggElement.textContent = '--.--';
      const aviso = document.getElementById('egg-updated-text');
      if (aviso) aviso.textContent = 'Consulta el precio de hoy';
    };

    const controladorHuevo = new AbortController();
    const limiteEsperaHuevo = setTimeout(() => controladorHuevo.abort(), 4000);

    fetch(PRECIO_HUEVO_URL, { signal: controladorHuevo.signal })
      .then((r) => r.json())
      .then((datos) => {
        clearTimeout(limiteEsperaHuevo);
        if (datos && datos.ok && datos.precio > 0) {
          animarPrecio(eggElement, datos.precio);
          mostrarFecha('egg-updated-text', 'egg-price-updated', datos.fecha);
        } else {
          sinPrecioHuevo();
        }
      })
      .catch(() => {
        clearTimeout(limiteEsperaHuevo);
        sinPrecioHuevo();
      });
  }
 
  // ----------------------------------------------------------
  // Copiar teléfono al portapapeles
  // En computadora: tocar el número lo copia. En celular: llama.
  // El botón "Copiar" funciona en ambos.
  // ----------------------------------------------------------
  const toast = document.createElement('div');
  toast.className = 'copy-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  document.body.appendChild(toast);
  let toastTimer;
 
  function mostrarAviso(texto) {
    toast.textContent = texto;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }
 
  async function copiarTexto(texto) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch (err) {
      // Respaldo para cuando la página se abre como archivo (sin https)
      const campo = document.createElement('textarea');
      campo.value = texto;
      campo.setAttribute('readonly', '');
      campo.style.position = 'fixed';
      campo.style.opacity = '0';
      document.body.appendChild(campo);
      campo.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(campo);
      return ok;
    }
  }
 
  const esComputadora = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
 
  document.querySelectorAll('[data-copy-phone]').forEach((el) => {
    const esEnlace = el.tagName === 'A';
    if (esEnlace && !esComputadora) return;   // en celular el enlace llama
    if (esEnlace) el.title = 'Clic para copiar el número';
 
    el.addEventListener('click', async (e) => {
      if (esEnlace) e.preventDefault();
      const numero = el.getAttribute('data-copy-phone');
      const ok = await copiarTexto(numero);
      mostrarAviso(ok ? 'Número copiado: ' + numero
                      : 'No se pudo copiar. Llama al ' + numero);
    });
  });
 
  // ----------------------------------------------------------
  // Productos: la foto cambia al tocarla (celular).
  // En computadora cambia sola al pasar el puntero (lo hace el CSS).
  // ----------------------------------------------------------
  document.querySelectorAll('.swap').forEach((foto) => {
    foto.addEventListener('click', () => {
      if (!window.matchMedia('(hover: none)').matches) return;
      foto.classList.toggle('is-alt');
    });
  });
 
  // ----------------------------------------------------------
  // Formulario de cotización (solo en inicio)
  // ----------------------------------------------------------
  const quoteForm = document.getElementById('quoteForm');
  if (!quoteForm) return;
 
  const modalElement = document.getElementById('cotizacionModal');
 
  // Si llegan desde "Nosotros" con index.html#cotizar, se abre la ventana
  if (window.location.hash === '#cotizar') {
    bootstrap.Modal.getOrCreateInstance(modalElement).show();
  }
 
  const submitBtn = quoteForm.querySelector('button[type="submit"]');
 
  quoteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
 
    const nombre = document.getElementById('userName').value.trim();
    const telefono = document.getElementById('userPhone').value.trim();
 
    const textoOriginal = submitBtn.textContent;
    submitBtn.textContent = 'Enviando...';
    submitBtn.disabled = true;
 
    try {
      const respuesta = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, telefono }),
      });
      const resultado = await respuesta.json();
 
      if (!resultado.ok) {
        alert(resultado.error || 'No se pudo enviar. Intenta de nuevo.');
        return;
      }
 
      alert(`¡Gracias ${nombre}! Su solicitud ha sido registrada. Nos comunicaremos al ${telefono} a la brevedad.`);
 
      // Cerrar la ventana emergente y limpiar los campos
      bootstrap.Modal.getInstance(modalElement).hide();
      quoteForm.reset();
    } catch (error) {
      alert('Error de conexión. Intenta de nuevo en unos minutos.');
    } finally {
      submitBtn.textContent = textoOriginal;
      submitBtn.disabled = false;
    }
  });
});