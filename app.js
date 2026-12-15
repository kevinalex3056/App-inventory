import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
      import {
        getAuth,
        signInWithEmailAndPassword,
        sendPasswordResetEmail,
        onAuthStateChanged,
        signOut,
      } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
      import {
        getFirestore,
        doc,
        setDoc,
        getDoc,
      } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";

      const firebaseConfig = {
        apiKey: "AIzaSyB_t1uM7Pflwp10YdQ5lZY4O4kHpyOzoxk",
        authDomain: "app-inventario-36014.firebaseapp.com",
        projectId: "app-inventario-36014",
        storageBucket: "app-inventario-36014.firebasestorage.app",
        messagingSenderId: "705898134060",
        appId: "1:705898134060:web:47ad5efe885c24dc33af89",
      };
      const app = initializeApp(firebaseConfig);
      const auth = getAuth(app);
      const db = getFirestore(app);

      const ICONS = {
        file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
        box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/>',
        phone:
          '<rect x="5" y="2" width="14" height="20" rx="3"/><line x1="10" y1="18" x2="14" y2="18"/>',
        plug: '<path d="M12 22v-5"/><path d="M9 7V2"/><path d="M15 7V2"/><path d="M6 13V8h12v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4z"/>',
        wallet:
          '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
        coins:
          '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
        chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
        settings:
          '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
        logout:
          '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
        plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
        search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
        x: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
        undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
        trash:
          '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
        edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/>',
        alert:
          '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
        sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
        moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
        download:
          '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
        upload:
          '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
        message:
          '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
        tag: '<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.83Z"/><circle cx="7" cy="7" r="1"/>',
        percentage:
          '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
        refresh:
          '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
        smartphone:
          '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
        swap: '<path d="M7 4v16"/><path d="M3 8l4-4 4 4"/><path d="M17 20V4"/><path d="M21 16l-4 4-4-4"/>',
        swapH:
          '<path d="M4 7h16"/><path d="M8 3 4 7l4 4"/><path d="M20 17H4"/><path d="M16 21l4-4-4-4"/>',
        zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
        copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        check: '<polyline points="20 6 9 17 4 12"/>',
        chevronDown: '<polyline points="6 9 12 15 18 9"/>',
        briefcase:
          '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
      };
      function icon(name, size = 20, sw = 1.9) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
      }
      function logoN(size = 20, sw = 2.6) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="M7 19V5l10 14V5"/></svg>`;
      }

      window.liquidateApartado = (id) => {
        const p = phones.find((x) => x.id === id);
        if (!p) return;
        const restante = Math.max(
          0,
          parseNum(p.price) - parseNum(p.apartadoAbono || 0),
        );

        openModal(`${modalHeader("Liquidar apartado - " + p.model)}
    <form id="fLiquidar" class="form-grid">
      <div class="field full"><label>Saldo restante a cobrar: <b>$${restante.toFixed(2)} USD</b></label></div>
      <div class="field full"><label>Cuenta donde entra el saldo restante</label>
        <select class="input" name="account">
          <option value="usd">Efectivo USD</option>
          <option value="usdt">USDT</option>
          <option value="zinli">Zinli</option>
          <option value="cop">Efectivo COP</option>
          <option value="mercantil">Mercantil Bs</option>
          <option value="bdv">Bco Venezuela Bs</option>
          <option value="bs_cash">Efectivo Bs</option>
        </select>
      </div>
      <div class="field full" id="liqBsRateWrap" style="display:none">
        <label>Tasa de cobro en Bs</label>
        <select class="input" name="bsRateType">
          <option value="bcv">Tasa BCV (${fNum(wallet.rateBcv || 0)} Bs)</option>
          <option value="p2p" selected>Tasa Binance P2P (${fNum(wallet.rateP2P || 0)} Bs)</option>
        </select>
      </div>
      <div class="modal-foot full">
        <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
        <button type="submit" class="btn green">${icon("tag", 15)} Liquidar y Vender</button>
      </div>
    </form>`);

        const accSelect = $('#fLiquidar [name="account"]');
        const bsWrap = $("#liqBsRateWrap");
        accSelect.onchange = () => {
          bsWrap.style.display = ["mercantil", "bdv", "bs_cash"].includes(
            accSelect.value,
          )
            ? "block"
            : "none";
        };
        accSelect.onchange();

        $("#fLiquidar").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const account = fd.get("account");
          const bsRateType = fd.get("bsRateType");

          pushUndo("Liquidar apartado · " + p.model);

          const processCredit = (accKey, usdAmount, rateChoice) => {
            const isBs = ["mercantil", "bdv", "bs_cash"].includes(accKey);
            if (isBs) {
              const rate =
                rateChoice === "p2p"
                  ? wallet.rateP2P || 1
                  : wallet.rateBcv || 1;
              wallet[accKey] += usdAmount * rate;
            } else if (accKey === "cop") {
              wallet.cop += usdAmount * (wallet.rate || 1);
            } else if (wallet[accKey] !== undefined) {
              wallet[accKey] += usdAmount;
            }
          };
          processCredit(account, restante, bsRateType);

          hist.push({
            id: uid(),
            type: "phone",
            name: p.model,
            imei: p.imei,
            cost:
              parseNum(p.cost) + parseNum(p.ship) + parseNum(p.extraCost || 0),
            sell: parseNum(p.price),
            client: p.apartadoClient || "Cliente Apartado",
            clientPhone: p.apartadoPhone || "",
            account: account,
            bsRateType: bsRateType,
            rate: account === "cop" ? wallet.rate : 1,
            snapshot: JSON.parse(JSON.stringify(p)),
            date: new Date().toISOString(),
          });

          movs.push({
            id: uid(),
            type: "ingreso",
            cat: "Venta",
            desc: `Liquidación Apartado: ${p.model} (${account.toUpperCase()})`,
            amt: restante,
            amount: restante,
            acc: account,
            currency: account,
            date: new Date().toISOString(),
          });

          phones = phones.filter((x) => x.id !== id);

          closeModal();
          await saveAll();
          showToast("¡Apartado liquidado y venta registrada!", true);
        };
      };

      window.prepApartado = (id) => {
            const p = phones.find((x) => x.id === id);
            if (!p) return;

            openModal(`${modalHeader("Registrar Apartado - " + p.model)}
    <form id="fApartado" class="form-grid">
      <div class="field full"><label>Nombre del cliente</label><input class="input" name="client" required placeholder="María Gómez" autofocus></div>
      <div class="field full"><label>WhatsApp del cliente</label><input class="input" name="phone" required placeholder="+584121234567"></div>
      <div class="field full"><label>Fecha límite de reserva</label><input class="input" name="deadline" type="date" required></div>
      <div class="field"><label>Abono / Seña inicial (USD)</label><input class="input" name="abono" type="text" inputmode="decimal" value="0.00" required></div>
      <div class="field"><label>Cuenta de abono</label>
        <select class="input" name="account">
          <option value="usd">Efectivo USD</option>
          <option value="usdt">USDT</option>
          <option value="zinli">Zinli</option>
          <option value="cop">Efectivo COP</option>
          <option value="mercantil">Mercantil Bs</option>
          <option value="bdv">Bco Venezuela Bs</option>
          <option value="bs_cash">Efectivo Bs</option>
        </select>
      </div>
      <div class="field full" id="apBsRateWrap" style="display:none">
        <label>Tasa de abono en Bs</label>
        <select class="input" name="bsRateType">
          <option value="bcv">Tasa BCV (${fNum(wallet.rateBcv || 0)} Bs)</option>
          <option value="p2p" selected>Tasa Binance P2P (${fNum(wallet.rateP2P || 0)} Bs)</option>
        </select>
      </div>
      <div class="modal-foot full">
        <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
        <button type="submit" class="btn primary">Confirmar Apartado</button>
      </div>
    </form>`);

            const accSelect = $('#fApartado [name="account"]');
            const bsWrap = $("#apBsRateWrap");
            accSelect.onchange = () => {
              bsWrap.style.display = ["mercantil", "bdv", "bs_cash"].includes(
                accSelect.value,
              )
                ? "block"
                : "none";
            };
            accSelect.onchange();

            $("#fApartado").onsubmit = async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              const abono = parseNum(fd.get("abono"));
              const account = fd.get("account");
              const bsRateType = fd.get("bsRateType");

              pushUndo("Apartar equipo · " + p.model);

              if (abono > 0) {
                const isBs = ["mercantil", "bdv", "bs_cash"].includes(account);
                if (isBs) {
                  const rate =
                    bsRateType === "p2p"
                      ? wallet.rateP2P || 1
                      : wallet.rateBcv || 1;
                  wallet[account] += abono * rate;
                } else if (account === "cop") {
                  wallet.cop += abono * (wallet.rate || 1);
                } else if (wallet[account] !== undefined) {
                  wallet[account] += abono;
                }

                movs.push({
                  id: uid(),
                  type: "ingreso",
                  cat: "Apartado",
                  itemId: p.id,
                  desc: `Abono Apartado ${p.model} (${fd.get("client")})`,
                  amt: abono,
                  amount: abono,
                  acc: account,
                  currency: account,
                  date: new Date().toISOString(),
                });
              }

              p.status = "Apartado";
              p.apartadoClient = fd.get("client");
              p.apartadoPhone = fd.get("phone");
              p.apartadoDeadline = fd.get("deadline");
              p.apartadoAbono = abono;
              p.apartadoAccount = account;

              closeModal();
              await saveAll();
              showToast("Equipo marcado como Apartado", true);
            };
          };

      window.cancelApartado = async (id) => {
        const p = phones.find((x) => x.id === id);
        if (!p) return;
        const abono = parseNum(p.apartadoAbono);
        const accKey = p.apartadoAccount || "usd";
        const limpiar = () => {
          p.status = "Disponible";
          delete p.apartadoClient; delete p.apartadoPhone;
          delete p.apartadoDeadline; delete p.apartadoAbono; delete p.apartadoAccount;
        };
        if (abono <= 0) {
          pushUndo("Cancelar apartado · " + p.model);
          limpiar(); await saveAll();
          showToast("Apartado cancelado · Equipo disponible", true);
          return;
        }
        openModal(`${modalHeader("Cancelar Apartado - " + p.model)}<div class="form-grid"><div class="field full"><p style="color:var(--muted);line-height:1.5">Cliente: <b style="color:var(--text)">${esc(p.apartadoClient || "Sin nombre")}</b><br>Abono: <b style="color:var(--text)">${abono.toFixed(2)} USD</b> (${accKey.toUpperCase()})</p></div><div class="modal-foot full" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" onclick="closeModals()">Volver</button><button type="button" class="btn ghost" id="btnKeepAb">Liberar sin devolver</button><button type="button" class="btn danger" id="btnRefAb">Devolver abono</button></div></div>`);
        $("#btnKeepAb").onclick = async () => {
          pushUndo("Cancelar apartado · " + p.model);
          limpiar(); closeModal(); await saveAll();
          showToast("Apartado cancelado · Equipo disponible", true);
        };
        $("#btnRefAb").onclick = async () => {
          pushUndo("Devolver apartado · " + p.model);
          if (["mercantil", "bdv", "bs_cash"].includes(accKey)) wallet[accKey] = Math.max(0, (wallet[accKey] || 0) - abono * (wallet.rateP2P || wallet.rateBcv || 1));
          else if (accKey === "cop") wallet.cop = Math.max(0, (wallet.cop || 0) - abono * (wallet.rate || 1));
          else if (wallet[accKey] !== undefined) wallet[accKey] = Math.max(0, (wallet[accKey] || 0) - abono);
          movs.push({ id: uid(), type: "gasto", cat: "Devolución Apartado", desc: `Devolución apartado: ${p.model}`, amt: abono, amount: abono, acc: accKey, currency: accKey, date: new Date().toISOString() });
          limpiar(); closeModal(); await saveAll();
          showToast("Abono devuelto y equipo disponible", true);
        };
      };

      let phoneStatusFilter = "Todos";
      let phones = [],
        acc = [],
        hist = [],
        movs = [];
      let catalogSelectedIds = {};

      function getStatusBadge(st) {
        const s = st || "Disponible";
        if (s === "Disponible")
          return `<span class="badge" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green)">Disponible</span>`;
        if (s === "En tránsito")
          return `<span class="badge" style="background:color-mix(in srgb, var(--amber) 12%, transparent);color:var(--amber)">En tránsito</span>`;
        if (s === "En revisión")
          return `<span class="badge" style="background:color-mix(in srgb, var(--purple) 12%, transparent);color:var(--purple)">En revisión</span>`;
        if (s === "Apartado")
          return `<span class="badge" style="background:color-mix(in srgb, var(--amber) 12%, transparent);color:var(--amber)">Apartado</span>`;
        if (s === "Vendido")
          return `<span class="badge" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green)">Vendido</span>`;
        return `<span class="badge" style="background:color-mix(in srgb, var(--muted) 12%, transparent);color:var(--text)">${esc(s)}</span>`;
      }

      window.setPhoneStatusFilter = (st) => {
        phoneStatusFilter = st;
        renderPhones();
      };

      window.toggleCatalogSelect = (id) => {
        catalogSelectedIds[id] = !catalogSelectedIds[id];
        renderPhones();
      };

      window.copyCatalogWhatsApp = (mode) => {
        let list = phones.filter(
          (p) => (p.status || "Disponible") === "Disponible",
        );
        if (mode === "selected") {
          list = phones.filter((p) => catalogSelectedIds[p.id]);
        }
        if (!list.length) {
          showToast("No hay equipos para copiar");
          return;
        }
        let text = `📦 *CATÁLOGO DE EQUIPOS DISPONIBLES* 📱\n\n`;
        list.forEach((p, idx) => {
          const cap = p.capacity ? ` (${p.capacity})` : "";
          const col = p.color ? ` - Color: ${p.color}` : "";
          const grade = p.grade ? ` [${p.grade}]` : "";
          const bat = p.bat ? ` | 🔋 ${p.bat}%` : "";
          text += `${idx + 1}. *${p.model}${cap}*${col}${grade}${bat}\n   💰 Precio: *$${(+p.price || 0).toFixed(2)} USD*\n\n`;
        });
        text += `✨ ¡Escríbenos para apartar el tuyo!`;
        navigator.clipboard
          .writeText(text)
          .then(() => {
            showToast("¡Catálogo copiado al portapapeles!", true);
          })
          .catch(() => {
            prompt("Copia tu catálogo:", text);
          });
      };

      let wallet = {
        usd: 0,
        cop: 0,
        usdt: 0,
        zinli: 0,
        mercantil: 0,
        bdv: 0,
        bs_cash: 0,
        rate: 4000,
        rateBcv: 0,
        rateP2P: 0,
        usdtZinli: 1,
      };
      let settings = {
        businessName: "Mi Negocio",
        theme: "light",
        lowStock: 2,
        waTemplate:
          "🧾 *RECIBO*\n\n👤 Cliente: {cliente}\n📱 Producto: {producto}\n💰 Total: ${precio}\n📅 {fecha}\n\n✅ Garantía activa. ¡Gracias por tu compra!",
      };
      let userUID = null;
      let currentTab = "phones";
      let searchQ = "";
      let pendingSale = null;
      let undoStack = [];
      let capitalExpanded = false; /* ⭐ Estado del desglose de capital */

      const $ = (s) => document.querySelector(s);
      const $$ = (s) => document.querySelectorAll(s);
      const uid = () => Date.now() + Math.random().toString(36).slice(2, 7);
      const parseNum = (val) => {
        if (val === null || val === undefined || val === "") return 0;
        if (typeof val === "number") return isNaN(val) ? 0 : val;
        const cleanStr = String(val).replace(",", ".").trim();
        const num = parseFloat(cleanStr);
        return isNaN(num) ? 0 : num;
      };
      const fMoney = (n, sym = "$") =>
        sym + parseNum(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
      const fNum = (n) =>
        parseNum(n).toLocaleString("en-US", { maximumFractionDigits: 4 });
      const escapeHTML = (s) =>
        String(s ?? "").replace(
          /[&<>"']/g,
          (c) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;",
            })[c],
        );
      const esc = escapeHTML;
      const fmtDate = (d) =>
        new Date(d).toLocaleDateString("es", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });

      const getInventoryAge = (dateStr) => {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return null;
        const diff = Date.now() - d.getTime();
        return Math.floor(diff / (1000 * 60 * 60 * 24));
      };

      function fmtPhone(p) {
        if (!p) return "";
        const digits = String(p).replace(/\D/g, "");
        if (!digits) return "";
        if (digits.length === 11 && digits.startsWith("0")) {
          return digits.slice(0, 4) + "-" + digits.slice(4);
        }
        if (digits.length === 12 && digits.startsWith("58")) {
          return "+58 " + digits.slice(2, 5) + "-" + digits.slice(5);
        }
        if (digits.length === 10 && digits.startsWith("4")) {
          return digits.slice(0, 3) + "-" + digits.slice(3);
        }
        if (digits.startsWith("0") && digits.length >= 10) {
          return digits.slice(0, 4) + "-" + digits.slice(4);
        }
        if (digits.length === 10)
          return (
            digits.slice(0, 3) +
            "-" +
            digits.slice(3, 6) +
            "-" +
            digits.slice(6)
          );
        return digits;
      }

      function normalizePhoneForWA(p) {
        if (!p) return "";
        let digits = String(p).replace(/\D/g, "");
        if (!digits) return "";
        if (digits.startsWith("58") && digits.length >= 12) return digits;
        if (digits.startsWith("0") && digits.length === 11) {
          return "58" + digits.slice(1);
        }
        if (digits.length === 10 && digits.startsWith("4")) {
          return "58" + digits;
        }
        return digits;
      }

      async function syncExchangeRates() {
        try {
          const [resVe, resEr] = await Promise.all([
            fetch("https://ve.dolarapi.com/v1/dolares", { signal: AbortSignal.timeout(5000) }),
            fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(5000) })
          ]);

          const dataVe = await resVe.json();
          const dataEr = await resEr.json();

          if (Array.isArray(dataVe)) {
            const bcv = dataVe.find(d => d.entidad === "BCV" || d.fuente === "bcv");
            const p2p = dataVe.find(d => d.entidad === "Paralelo" || d.fuente === "enparalelovzla" || d.fuente === "paralelo");

            if (bcv && bcv.promedio) {
              wallet.rateBcv = bcv.promedio;
              localStorage.setItem("rateBcv", bcv.promedio);
            }
            if (p2p && p2p.promedio) {
              wallet.rateP2P = p2p.promedio;
              wallet.rateParalelo = p2p.promedio;
              localStorage.setItem("rateP2P", p2p.promedio);
            }
          }

          if (dataEr && dataEr.rates && dataEr.rates.COP) {
            wallet.rate = dataEr.rates.COP;
            localStorage.setItem("rateCop", dataEr.rates.COP);
          }

          wallet.lastRateUpdate = new Date().toISOString();
          localStorage.setItem("lastRateUpdate", wallet.lastRateUpdate);

          console.log("Tasas sincronizadas:", {
            bcv: wallet.rateBcv,
            p2p: wallet.rateP2P,
            cop: wallet.rate,
            date: wallet.lastRateUpdate
          });

          await saveAll();
          if (typeof renderWallet === "function") renderWallet();
        } catch (e) {
          console.warn("Sin conexión o timeout. Usando respaldo de localStorage.");
          const cachedBcv = localStorage.getItem("rateBcv");
          const cachedP2p = localStorage.getItem("rateP2P");
          const cachedCop = localStorage.getItem("rateCop");
          const cachedDate = localStorage.getItem("lastRateUpdate");

          if (cachedBcv) wallet.rateBcv = parseNum(cachedBcv);
          if (cachedP2p) wallet.rateP2P = parseNum(cachedP2p);
          if (cachedCop) wallet.rate = parseNum(cachedCop);
          wallet.lastRateUpdate = cachedDate;
        }
      }

      const ACCOUNTS = {
        usd: { label: "Efectivo USD", sym: "$", cur: "USD" },
        cop: { label: "Efectivo COP", sym: "$", cur: "COP" },
        usdt: { label: "USDT", sym: "$", cur: "USDT" },
        zinli: { label: "Zinli", sym: "$", cur: "Zinli" },
        mercantil: { label: "Mercantil Bs", sym: "Bs", cur: "VES" },
        bdv: { label: "Bco Venezuela", sym: "Bs", cur: "VES" },
        bs_cash: { label: "Efectivo Bs", sym: "Bs", cur: "VES" },
      };

      function usdValueOf(key) {
        const zinliPerUsdt = wallet.usdtZinli || 1;
        const copPerUsd = wallet.rate || 1;
        const p2pRate = wallet.rateP2P || 1;
        switch (key) {
          case "usd":
            return 1;
          case "usdt":
            return 1;
          case "zinli":
            return 1 / zinliPerUsdt;
          case "cop":
            return 1 / copPerUsd;
          case "mercantil":
          case "bdv":
          case "bs_cash":
            return 1 / p2pRate;
        }
        return 1;
      }
      function calcConvert(from, to, amount) {
        if (!amount || amount <= 0)
          return { out: 0, rateLabel: "—", isP2P: false };
        if (from === to)
          return {
            out: amount,
            rateLabel: "Mismo tipo de cuenta",
            isP2P: false,
          };
        const pairRate = usdValueOf(from) / usdValueOf(to);
        const out = amount * pairRate;
        const isP2P =
          (from === "usdt" && to === "zinli") ||
          (from === "zinli" && to === "usdt");
        let rateLabel = "";
        if (isP2P) {
          rateLabel =
            from === "usdt"
              ? `1 USDT = ${fNum(pairRate)} Zinli`
              : `1 Zinli = ${fNum(pairRate)} USDT`;
        } else if (from !== "cop" && to === "cop") {
          rateLabel = `× ${fMoney(wallet.rate, "$")} COP/USD`;
        } else if (from === "cop" && to !== "cop") {
          rateLabel = `÷ ${fMoney(wallet.rate, "$")} COP/USD`;
        } else {
          rateLabel = `1 ${ACCOUNTS[from].cur} = ${fNum(pairRate)} ${ACCOUNTS[to].cur}`;
        }
        return { out, rateLabel, isP2P };
      }

      /* ============================================================
   CAPITAL DEL NEGOCIO
   - Disponible: suma de todas las cuentas convertidas a USD
   - Accesorios: costo unitario × stock (lo invertido)
   - Equipos: suma de costos de cada teléfono en stock
============================================================ */
      function calculateCapital() {
        const p2pRate = wallet.rateP2P > 0 ? wallet.rateP2P : 1;
        const copRate = wallet.rate > 0 ? wallet.rate : 1;
        const zinliUsdt = wallet.usdtZinli > 0 ? wallet.usdtZinli : 1;

        const usdDisp = parseNum(wallet.usd);
        const usdtDisp = parseNum(wallet.usdt);
        const zinliDisp = parseNum(wallet.zinli) / zinliUsdt;
        const copDisp = parseNum(wallet.cop) / copRate;

        const mercantilUsd = parseNum(wallet.mercantil) / p2pRate;
        const bdvUsd = parseNum(wallet.bdv) / p2pRate;
        const bsCashUsd = parseNum(wallet.bs_cash) / p2pRate;

        const disponible =
          usdDisp +
          usdtDisp +
          zinliDisp +
          copDisp +
          mercantilUsd +
          bdvUsd +
          bsCashUsd;

        const accUnits = acc.reduce((s, a) => s + parseNum(a.qty), 0);
        const accCost = acc.reduce(
          (s, a) => s + parseNum(a.cost) * parseNum(a.qty) + parseNum(a.ship),
          0,
        );

        const phoneCount = phones.length;
        const phonesCost = phones.reduce(
          (s, p) =>
            s +
            parseNum(p.cost) +
            parseNum(p.ship) +
            parseNum(p.extraCost || 0),
          0,
        );

        return {
          disponible,
          accCost,
          accUnits,
          accTypes: acc.length,
          phonesCost,
          phoneCount,
          total: disponible + accCost + phonesCost,
        };
      }

      window.toggleCapital = () => {
        capitalExpanded = !capitalExpanded;
        renderWallet();
      };

      function applyTheme() {
        document.documentElement.dataset.theme = settings.theme;
        document
          .querySelector('meta[name="theme-color"]')
          ?.setAttribute(
            "content",
            settings.theme === "dark" ? "#000000" : "#F5F5F7",
          );
      }

      function snapshot() {
        return JSON.parse(JSON.stringify({ phones, acc, hist, movs, wallet }));
      }
      function pushUndo(label) {
        undoStack.push({
          label,
          snapshot: snapshot(),
          at: new Date().toISOString(),
        });
        if (undoStack.length > 30) undoStack.shift();
      }
      async function undoLast() {
        const entry = undoStack.pop();
        if (!entry) {
          showToast("No hay cambios que deshacer");
          return;
        }
        const s = entry.snapshot;
        phones = s.phones;
        acc = s.acc;
        hist = s.hist;
        movs = s.movs;
        wallet = s.wallet;

        await saveAll();

        // Re-renderizar pantallas
        if (typeof renderAll === "function") renderAll();
        else {
          if (typeof renderPhones === "function") renderPhones();
          if (typeof renderAcc === "function") renderAcc();
          if (typeof renderWallet === "function") renderWallet();
        }

        showToast("Deshecho: " + entry.label);
      }

      let toastTimers = new WeakMap();
      function showToast(msg, undoable = false) {
        const wrap = $("#toasts");
        const el = document.createElement("div");
        el.className = "toast";
        el.innerHTML =
          `<span class="msg">${esc(msg)}</span>` +
          (undoable
            ? `<button class="undo">${icon("undo", 14, 2.1)} Deshacer</button>`
            : "");
        wrap.appendChild(el);
        requestAnimationFrame(() => el.classList.add("show"));
        if (undoable)
          el.querySelector(".undo").onclick = async () => {
            closeToast(el);
            await undoLast();
          };
        const t = setTimeout(() => closeToast(el), 6500);
        toastTimers.set(el, t);
      }
      function closeToast(el) {
        clearTimeout(toastTimers.get(el));
        el.classList.remove("show");
        setTimeout(() => el.remove(), 250);
      }

      onAuthStateChanged(auth, async (user) => {
        if (user) {
          userUID = user.uid;
          $("#loginScreen").style.display = "";
          $("#loginScreen").classList.add("hidden");
          $("#mainApp").style.display = "";
          $("#mainApp").classList.remove("hidden");
          $("#fabBtn").style.display = "";
          $("#fabBtn").classList.remove("hidden");
          const bottomNav = document.querySelector(".bottom-nav");
          if (bottomNav) {
            bottomNav.style.display = "";
            bottomNav.classList.remove("hidden");
          }
          await loadData();
          bootUI();
          switchTab("phones");
        } else {
          userUID = null;
          $("#mainApp").style.display = "";
          $("#mainApp").classList.add("hidden");
          $("#fabBtn").style.display = "";
          $("#fabBtn").classList.add("hidden");
          const bottomNav = document.querySelector(".bottom-nav");
          if (bottomNav) {
            bottomNav.style.display = "";
            bottomNav.classList.add("hidden");
          }
          $("#loginScreen").style.display = "";
          $("#loginScreen").classList.remove("hidden");
        }
      });
      window.login = async (e) => {
        if (e) e.preventDefault();
        const btn = $("#loginBtn");
        const errorEl = $("#loginError");
        errorEl.classList.remove("show");
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Entrando...";
        }
        try {
          await signInWithEmailAndPassword(
            auth,
            $("#emailInput").value.trim(),
            $("#passwordInput").value,
          );
        } catch (err) {
          errorEl.classList.add("show");
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Entrar";
          }
        }
      };
      window.logout = () => signOut(auth);
      window.resetPassword = () => {
        const e = prompt("Ingresa tu correo para recuperar contraseña:");
        if (!e) return;
        sendPasswordResetEmail(auth, e)
          .then(() => alert("Correo enviado."))
          .catch(() => alert("Error al enviar."));
      };

      async function loadData() {
        $("#loader").style.display = "grid";
        try {
          const snap = await getDoc(doc(db, "business_data", userUID));
          if (snap.exists()) {
            const d = snap.data();
            phones = d.phones || [];
            acc = d.acc || [];
            hist = d.hist || [];
            movs = d.movs || [];
            // Migración de wallet v3.0
            wallet = Object.assign(
              {
                usd: 0,
                cop: 0,
                usdt: 0,
                zinli: 0,
                mercantil: 0,
                bdv: 0,
                bs_cash: 0,
                rate: 4000,
                rateBcv: 0,
                rateP2P: 0,
                usdtZinli: 1,
              },
              d.wallet || {},
            );
            settings = Object.assign(settings, d.settings || {});

            // Sincronizar tasas al iniciar sesión
            syncExchangeRates();
          }
          applyTheme();
        } catch (e) {
          console.error(e);
          alert("Error al cargar los datos.");
        }
        $("#loader").style.display = "none";
      }
      async function saveAll() {
        $("#loader").style.display = "grid";
        try {
          const cleanData = JSON.parse(
            JSON.stringify({ phones, acc, hist, movs, wallet, settings }),
          );
          await setDoc(doc(db, "business_data", userUID), cleanData);
          render();
        } catch (e) {
          console.error(e);
          alert("No se pudo guardar: " + (e.message || e));
        }
        $("#loader").style.display = "none";
      }

      function bootUI() {
        $("#loginLogo").innerHTML = logoN(30, 2.4);
        $("#brandMark").innerHTML = logoN(20, 2.7);
        $("#settingsBtn").innerHTML = icon("settings", 18);
        $("#logoutBtn").innerHTML = icon("logout", 18);
        $("#searchIcon").innerHTML = icon("search", 16, 2);
        $("#fabBtn").innerHTML = icon("plus", 22, 2.4);
        ["phones", "acc", "wallet", "history", "settings"].forEach((t) => {
          const el = document.getElementById("navIcons-" + t);
          const ic = {
            phones: "phone",
            acc: "plug",
            wallet: "wallet",
            history: "chart",
            settings: "settings",
          }[t];
          if (el) el.innerHTML = icon(ic, 20, 1.9);
        });
        render();
      }

      window.switchTab = (tab, ev) => {
        currentTab = tab;
        searchQ = "";
        const si = $("#searchInput");
        if (si) si.value = "";
        $$(".nav-item").forEach((el) =>
          el.classList.toggle("active", el.dataset.tab === tab),
        );
        $$(".view").forEach((el) => {
          el.classList.toggle("active", el.id === "view-" + tab);
          if (el.id === "view-" + tab) {
            el.style.animation = 'none';
            el.offsetHeight; 
            el.style.animation = null;
          }
        });
        const showSearch = tab === "phones" || tab === "acc";
        $("#searchWrap").style.display = showSearch ? "flex" : "none";
        const fab = $("#fabBtn");
        fab.classList.toggle("hide", tab === "history" || tab === "settings");
        render();
      };

      window.render = render;
      function render() {
        searchQ = ($("#searchInput")?.value || "").toLowerCase().trim();
        $("#brandName").textContent = settings.businessName || "Mi Negocio";
        if (currentTab === "phones") renderPhones();
        if (currentTab === "acc") renderAcc();
        if (currentTab === "wallet") renderWallet();
        if (currentTab === "history") renderHistory();
        if (currentTab === "settings") renderSettings();
        updateHeaderSub();
      }
      function updateHeaderSub() {
        const map = {
          phones: `${phones.length} equipos en inventario`,
          acc: `${acc.length} tipos de accesorios`,
          wallet: `Capital: ${fMoney(calculateCapital().total)}`,
          history: `${hist.length} ventas registradas`,
          settings: "Preferencias de la aplicación",
        };
        $("#headerSub").textContent = map[currentTab] || "";
      }

      window.setPhoneStatusFilter = (st) => {
        phoneStatusFilter = st;
        renderPhones();
      };

      window.toggleCatalogSelect = (id) => {
        catalogSelectedIds[id] = !catalogSelectedIds[id];
        renderPhones();
      };

      function renderPhones() {
        let cost = 0,
          price = 0;
        const q = (searchQ || "").toLowerCase().trim();
        const stFilter = phoneStatusFilter || "todos";

        const items = phones.filter((p) => {
          const statusMatch =
            stFilter === "todos" || (p.status || "Disponible") === stFilter;
          if (!statusMatch) return false;
          if (!q) return true;
          if (q === "pendiente" || q === "envio" || q === "envío")
            return p.shipStatus === "pendiente";
          return (
            (p.model || "").toLowerCase().includes(q) ||
            (p.capacity || "").toLowerCase().includes(q) ||
            (p.color || "").toLowerCase().includes(q) ||
            (p.status || "").toLowerCase().includes(q) ||
            (p.imei || "").toLowerCase().includes(q) ||
            (p.notes || "").toLowerCase().includes(q) ||
            (p.shipStatus || "").toLowerCase().includes(q)
          );
        });

        items.forEach((p) => {
          cost +=
            parseNum(p.cost) + parseNum(p.ship) + parseNum(p.extraCost || 0);
          price += parseNum(p.price);
        });
        const totalMargin = price - cost;
        const totalRoi = cost > 0 ? ((totalMargin / cost) * 100).toFixed(1) : 0;

        $("#dashGrid").innerHTML = `
    <div class="dash-card"><div class="lbl">${icon("box", 11)} Inversión</div><div class="val">${fMoney(cost)}</div></div>
    <div class="dash-card"><div class="lbl">${icon("chart", 11)} Proyectado</div><div class="val acc">${fMoney(price)}</div></div>
    <div class="dash-card"><div class="lbl">${icon("percentage", 11)} Ganancia</div><div class="val pos">+${fMoney(totalMargin)} · ${totalRoi}%</div></div>`;

        const selectedCount = Object.keys(catalogSelectedIds).filter(
          (k) => catalogSelectedIds[k],
        ).length;

        const filtersHtml = `
    <div style="display:flex;gap:6px;margin-bottom:12px;overflow-x:auto;padding-bottom:4px">
      <button class="btn sm ${stFilter === "todos" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('todos')">Todos (${phones.length})</button>
      <button class="btn sm ${stFilter === "Disponible" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('Disponible')">Disponible (${phones.filter((x) => (x.status || "Disponible") === "Disponible").length})</button>
      <button class="btn sm ${stFilter === "En tránsito" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('En tránsito')">En tránsito (${phones.filter((x) => x.status === "En tránsito").length})</button>
      <button class="btn sm ${stFilter === "En revisión" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('En revisión')">En revisión (${phones.filter((x) => x.status === "En revisión").length})</button>
      <button class="btn sm ${stFilter === "Apartado" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('Apartado')">Apartado (${phones.filter((x) => x.status === "Apartado").length})</button>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
      <button class="btn ghost sm" onclick="copyCatalogWhatsApp('all')" style="flex:1;border: 1px solid var(--border-color);color: var(--green);">${icon("share", 14)} Catálogo WhatsApp (Todos)</button>
      ${selectedCount > 0 ? `<button class="btn primary sm" onclick="copyCatalogWhatsApp('selected')" style="flex:1;border: 1px solid var(--green);background: var(--green-bg);color: var(--green);">${icon("share", 14)} Cotización WhatsApp (${selectedCount})</button>` : ""}
    </div>
  `;

        if (!items.length) {
          $("#view-phones").innerHTML =
            filtersHtml +
            emptyState(
              "phone",
              "Sin equipos",
              searchQ
                ? "No se encontraron equipos con esa búsqueda."
                : "Presiona el botón + para agregar tu primer equipo.",
            );
          return;
        }
        $("#view-phones").innerHTML =
          filtersHtml +
           items
             .map((p, index) => {
               const costBase = parseNum(p.cost);
               const costShip = parseNum(p.ship);
               const costExtra = parseNum(p.extraCost || 0);
               const totalCost = costBase + costShip + costExtra;
               const margin = parseNum(p.price) - totalCost;
               const roi = totalCost > 0 ? ((margin / totalCost) * 100).toFixed(1) : 0;
               const lowBat = (+p.bat || 100) < 80;
               const isApartado = p.status === "Apartado";
               const abono = parseNum(p.apartadoAbono || 0);
               const saldoRestante = Math.max(0, parseNum(p.price) - abono);
               const isSelected = !!catalogSelectedIds[p.id];
               const ageDays = getInventoryAge(p.date);
               const ageBadge = ageDays !== null ? `<span class="badge age${ageDays > 25 ? " slow" : ""}">${ageDays}d</span>` : "";
                 const extraStr = costExtra > 0 ? ` + ${fMoney(costExtra)}` : "";
                 const costBreakdown = costShip > 0 || costExtra > 0
                   ? `<span class="cost-breakdown" style="font-size:11px;color:var(--muted);margin-left:0;text-align:left;display:block;">${fMoney(costBase)} + ${fMoney(costShip)}${extraStr} ENVÍO</span>`
                   : "";

               return `
       <div class="card" style="${isSelected ? "border-color:var(--accent);background:var(--surface-2)" : ""}; --i:${index}">
         <div class="row">
           <div style="display:flex;align-items:center;gap:10px">
             <input type="checkbox" ${isSelected ? "checked" : ""} onchange="toggleCatalogSelect('${p.id}')" style="width:18px;height:18px;cursor:pointer">
             <div class="thumb">${icon("phone", 20)}</div>
           </div>
           <div class="info">
               <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
                 <div>
                   <div style="font-size:0.6875rem;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--muted);margin-bottom:2px">
                     ${esc(p.capacity || "Equipo")} ${p.color ? `· ${esc(p.color)}` : ""} ${p.grade ? `· ${esc(p.grade)}` : ""}
                   </div>
                   <div class="title" style="font-size:1rem;font-weight:600">${esc(p.model)}</div>
                 </div>
                 ${getStatusBadge(p.status)}
               </div>
               <div class="sub" style="margin-top:4px">
                 IMEI: ${esc(p.imei)}
               </div>

             ${
               isApartado
                 ? `
               <div style="margin-top:8px;padding:8px 10px;background:var(--surface-2);border-radius:8px;border:1px solid var(--border);font-size:12px">
                 <div><b>Cliente:</b> ${esc(p.apartadoClient || "N/A")} (${esc(p.apartadoPhone || "N/A")})</div>
                 <div><b>Abono inicial:</b> ${fMoney(abono)} | <b style="color:var(--accent)">Saldo por cobrar: ${fMoney(saldoRestante)}</b></div>
                 ${p.apartadoDeadline ? `<div><b>Fecha límite:</b> ${fmtDate(p.apartadoDeadline)}</div>` : ""}
               </div>
             `
                 : ""
             }

             <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
               <span class="badge ${lowBat ? "warn" : ""}">${esc(p.bat)}% batería</span>
               <span class="badge neutral">${fmtDate(p.date)}</span>
               ${ageBadge}
               ${p.extraCost > 0 ? `<span class="badge neutral">Extra: +${fMoney(p.extraCost)}</span>` : ""}
               ${p.shipStatus === "pendiente" ? `<button class="btn warn sm" style="padding:2px 8px;font-size:11px" onclick="payShip('phone','${p.id}')">${icon("truck", 12)} Pagar envío (${fMoney(+p.ship || 0)})</button>` : ""}
             </div>

             <div class="meta-row" style="grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border);">
               <span>Costo<b style="font-variant-numeric:tabular-nums">${fMoney(totalCost)}</b>${costBreakdown}</span>
               <span>Venta<b style="font-variant-numeric:tabular-nums">${fMoney(p.price)}</b></span>
               <span>Ganancia<b class="${margin >= 0 ? "pos" : "neg"}" style="font-variant-numeric:tabular-nums">${margin >= 0 ? "+" : ""}${fMoney(margin)} · ${roi}%</b></span>
             </div>
           </div>
         </div>
        <div class="actions" style="display:flex; gap:6px; margin-top:12px; align-items:center;">
          ${
            isApartado
              ? `
            <button class="btn green sm" style="flex:1" onclick="liquidateApartado('${p.id}')">${icon("check", 14)} Liquidar</button>
            <button class="btn ghost sm" style="flex:1" onclick="cancelApartado('${p.id}')">${icon("x", 14)} Cancelar</button>
          `
              : `
            <button class="btn green sm" style="flex:1" onclick="prepSell('phone','${p.id}')">${icon("tag", 14)} Vender</button>
            <button class="btn ghost sm" style="flex:1" onclick="prepApartado('${p.id}')" title="Apartar equipo">${icon("briefcase", 14)} Apartar</button>
          `
          }
          <button class="btn ghost sm" onclick="editPhone('${p.id}')" style="width:32px;padding:0;justify-content:center" title="Editar">${icon("edit", 14)}</button>
          <button class="btn ghost sm" onclick="confirmDelete('phone','${p.id}')" style="width:32px;padding:0;justify-content:center;color:var(--red)" title="Eliminar">${icon("trash", 14)}</button>
        </div>
      </div>`;
            })
            .join("");
      }

      function renderAcc() {
        let inv = 0;
        const q = (searchQ || "").toLowerCase().trim();
        const items = acc.filter((a) => {
          if (!q) return true;
          if (q === "pendiente" || q === "envio" || q === "envío")
            return a.shipStatus === "pendiente";
          return (
            (a.name || "").toLowerCase().includes(q) ||
            (a.notes || "").toLowerCase().includes(q) ||
            (a.shipStatus || "").toLowerCase().includes(q)
          );
        });
        items.forEach(
          (a) => (inv += parseNum(a.cost) * parseNum(a.qty) + parseNum(a.ship)),
        );
        $("#dashGrid").innerHTML =
          `<div class="dash-card wide" style="background:var(--green-bg);border-color:transparent">
    <div class="lbl" style="color:var(--green)">${icon("coins", 12)} Valor inventario accesorios</div>
    <div class="val pos" style="font-size:22px;margin-top:6px">${fMoney(inv)}</div></div>`;
        if (!items.length) {
          $("#view-acc").innerHTML = emptyState(
            "plug",
            "Sin accesorios",
            searchQ
              ? "No se encontraron coincidencias."
              : "Presiona + para agregar accesorios.",
          );
          return;
        }
        $("#view-acc").innerHTML = items
          .map((a, index) => {
            const low = a.qty <= (settings.lowStock || 2);
            const costBase = parseNum(a.cost);
            const costShip = parseNum(a.ship);
            const totalCost = costBase + costShip;
            const margin = parseNum(a.price) - totalCost;
            const roi = totalCost > 0 ? ((margin / totalCost) * 100).toFixed(1) : 0;
            const ageDays = getInventoryAge(a.date);
            const ageBadge = ageDays !== null ? `<span class="badge age${ageDays > 25 ? " slow" : ""}">${ageDays}d</span>` : "";
            const costBreakdown = costShip > 0
              ? `<span class="cost-breakdown" style="font-size:11px;color:var(--muted);margin-left:8px">${fMoney(costBase)} + ${fMoney(costShip)} envío</span>`
              : "";

            return `
       <div class="card ${low ? "warn" : ""}" style="--i:${index}">
         <div class="row">
           <div class="thumb">${icon("plug", 20)}</div>
           <div class="info">
             <div class="title">${esc(a.name)}</div>
             <div class="sub">
   Costo ${fMoney(totalCost)}${costBreakdown} · Venta ${fMoney(a.price)}
   ${a.shipStatus === "pendiente" ? `<button class="btn warn sm" style="margin-left:6px;padding:2px 6px;font-size:10px" onclick="payShip('acc','${a.id}')">${icon("truck", 11)} Pagar envío (${fMoney(+a.ship || 0)})</button>` : ""}
 </div>
             <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
               <span class="badge neutral">${fmtDate(a.date)}</span>
               ${ageBadge}
             </div>
             <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;padding-top:10px;border-top:1px solid var(--border)">
               <div class="stock">
                 <button onclick="modStock('${a.id}', -1)">${icon("x", 12, 2.5)}</button>
                 <b>${a.qty}</b>
                 <button onclick="modStock('${a.id}', 1)">${icon("plus", 12, 2.5)}</button>
               </div>
               <div style="display:flex;gap:6px;align-items:center">
                 <span style="font-size:12px;font-variant-numeric:tabular-nums;font-weight:600;color:var(--muted)">ROI: ${roi}%</span>
   <button class="btn green sm" onclick="prepSell('acc','${a.id}')">${icon("tag", 13)} Vender</button>
   <button class="btn ghost sm" onclick="editAcc('${a.id}')" style="padding:0 10px">${icon("edit", 13)}</button>
   <button class="btn ghost sm" onclick="confirmDelete('acc','${a.id}')" style="padding:0 10px">${icon("trash", 13)}</button>
 </div>
             </div>
             ${low ? `<div style="margin-top:10px"><span class="badge warn">${icon("alert", 11)} Stock bajo</span></div>` : ""}
           </div>
         </div>
       </div>`;
          })
          .join("");
      }

      function renderWallet() {
        const capital = calculateCapital();
        const recent = movs.slice(-12).reverse();
        // Calcular total de envíos pendientes en inventario
        const pendingShipTotal =
          phones
            .filter((p) => p.shipStatus === "pendiente")
            .reduce((sum, p) => sum + (+p.ship || 0), 0) +
          acc
            .filter((a) => a.shipStatus === "pendiente")
            .reduce((sum, a) => sum + (+a.ship || 0), 0);

        /* Dashboard del header — ahora muestra el CAPITAL TOTAL */
        $("#dashGrid").innerHTML = `
    <div class="dash-card wide" style="background:linear-gradient(135deg, var(--surface) 0%, var(--surface-2) 100%)">
      <div class="lbl" style="color:var(--accent)">${icon("briefcase", 12)} Capital total del negocio</div>
      <div class="val acc" style="font-size:26px;margin-top:6px">${fMoney(capital.total)}</div>
      <div style="font-size:11px;color:var(--faint);margin-top:3px">Disponible + Equipos + Accesorios</div>
    </div>
    ${
      pendingShipTotal > 0
        ? `
    <div class="dash-card wide" style="border-left:4px solid var(--amber);background:var(--surface);grid-column:1/-1">
      <div class="lbl" style="color:var(--amber)">${icon("truck", 12)} Envíos pendientes por pagar</div>
      <div class="val" style="font-size:22px;margin-top:6px;color:var(--amber)">${fMoney(pendingShipTotal)}</div>
      <div style="font-size:11px;color:var(--faint);margin-top:3px">Por descontar de caja</div>
    </div>
    `
        : ""
    }
  `;

        $("#view-wallet").innerHTML = `
    <!-- ========== TARJETA CAPITAL DESPLEGABLE ========== -->
    <div class="capital-card ${capitalExpanded ? "expanded" : ""}" onclick="toggleCapital()">
      <div class="capital-main">
        <div class="capital-info">
          <div class="cap-lbl">${icon("briefcase", 11, 2.2)} Capital del negocio</div>
          <div class="cap-amt">${fMoney(capital.total)}</div>
          <div class="cap-sub">${capitalExpanded ? "Toca para ocultar el desglose" : "Toca para ver el desglose completo"}</div>
        </div>
        <div class="capital-toggle">${icon("chevronDown", 18, 2.3)}</div>
      </div>

      ${
        capitalExpanded
          ? `
        <div class="capital-breakdown">
          <div class="cap-row">
            <span class="cap-dot green"></span>
            <span class="cap-name">
              Disponible en caja
              <small>USD, USDT, Zinli y COP (convertidos)</small>
            </span>
            <span class="cap-val">${fMoney(capital.disponible)}</span>
          </div>

          <div class="cap-row">
            <span class="cap-dot blue"></span>
            <span class="cap-name">
              Equipos en stock
              <small>${capital.phoneCount} ${capital.phoneCount === 1 ? "equipo" : "equipos"} · a costo</small>
            </span>
            <span class="cap-val">${fMoney(capital.phonesCost)}</span>
          </div>

          <div class="cap-row">
            <span class="cap-dot purple"></span>
            <span class="cap-name">
              Accesorios
              <small>${capital.accTypes} ${capital.accTypes === 1 ? "tipo" : "tipos"} · ${capital.accUnits} ${capital.accUnits === 1 ? "unidad" : "unidades"} · a costo</small>
            </span>
            <span class="cap-val">${fMoney(capital.accCost)}</span>
          </div>

          <div class="cap-row total">
            <span class="cap-name">Total global</span>
            <span class="cap-val">${fMoney(capital.total)}</span>
          </div>

          <div class="cap-hint">
            El <b>disponible</b> es dinero líquido listo para usar.<br>
            Los <b>equipos</b> y <b>accesorios</b> representan lo que ya invertiste (a precio de costo).
          </div>
        </div>
      `
          : ""
      }
    </div>

    <!-- ========== TASAS BCV Y P2P ========== -->
    <div class="rates-bar" style="grid-template-columns:repeat(3,1fr)">
      <div class="rate-pill" onclick="updateBcvRate()">
        <div class="edit-mini">${icon("edit", 12)}</div>
        <div class="lbl" style="color:var(--accent)">${icon("refresh", 10)} Tasa BCV</div>
        <div class="val" style="color:var(--accent);font-size:15px">${fNum(wallet.rateBcv)} Bs</div>
        <div class="hint">Oficial BCV</div>
      </div>
      <div class="rate-pill p2p" onclick="updateP2PRate()">
        <div class="edit-mini">${icon("edit", 12)}</div>
        <div class="lbl" style="color:var(--green)">${icon("zap", 10)} Tasa Binance P2P</div>
        <div class="val" style="color:var(--green);font-size:15px">${fNum(wallet.rateP2P)} Bs</div>
        <div class="hint">Mercado / Reposición</div>
      </div>
      <div class="rate-pill" onclick="updateRate()">
        <div class="edit-mini">${icon("edit", 12)}</div>
        <div class="lbl" style="color:var(--amber)">${icon("coins", 10)} Tasa COP</div>
        <div class="val" style="color:var(--amber);font-size:15px">${fMoney(wallet.rate, "$")}</div>
        <div class="hint">COP / USD</div>
      </div>
    </div>

    <!-- ========== SALDOS POR CUENTA (INCLUYENDO BOLÍVARES) ========== -->
    <div class="wallet-grid" style="grid-template-columns:repeat(3,1fr)">
      <div class="wallet-card">
        <div class="cur">${icon("wallet", 11)} Efectivo USD</div>
        <div class="amt">${fMoney(wallet.usd)}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} USDT</div>
        <div class="amt">${fMoney(wallet.usdt)}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("wallet", 11)} Zinli</div>
        <div class="amt">${fMoney(wallet.zinli)}</div>
        <div class="hint" style="font-size:10px;color:var(--faint);margin-top:2px">≈ $${fNum(wallet.zinli / (wallet.usdtZinli || 1))}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} Mercantil Bs</div>
        <div class="amt" style="font-size:16px">${fNum(wallet.mercantil)} Bs</div>
        <div class="hint" style="font-size:10px;color:var(--green);margin-top:2px;font-variant-numeric:tabular-nums">≈ $${fNum(wallet.mercantil / (wallet.rateP2P || 1))}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} Bco Venezuela Bs</div>
        <div class="amt" style="font-size:16px">${fNum(wallet.bdv)} Bs</div>
        <div class="hint" style="font-size:10px;color:var(--green);margin-top:2px;font-variant-numeric:tabular-nums">≈ $${fNum(wallet.bdv / (wallet.rateP2P || 1))}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} Efectivo Bs</div>
        <div class="amt" style="font-size:16px">${fNum(wallet.bs_cash)} Bs</div>
        <div class="hint" style="font-size:10px;color:var(--green);margin-top:2px;font-variant-numeric:tabular-nums">≈ $${fNum(wallet.bs_cash / (wallet.rateP2P || 1))}</div>
      </div>
      <div class="wallet-card total" style="grid-column:1/-1">
        <div class="cur">${icon("coins", 11)} Equivalente COP</div>
        <div class="amt" style="font-size:22px;font-variant-numeric:tabular-nums">${fMoney(wallet.cop, "$")} COP</div>
      </div>
    </div>

    <!-- ========== ACCIONES ========== -->
    <div class="wallet-actions">
      <button class="btn primary" onclick="newWalletMove()">${icon("plus", 16)} Movimiento</button>
      <button class="btn ghost" onclick="newTransfer()" style="border-color:var(--accent);color:var(--accent)">${icon("swap", 16)} Transferir</button>
    </div>
    <div class="wallet-actions" style="grid-template-columns:1fr">
      <button class="btn ghost" onclick="newTransfer('usdt','zinli')" style="border-color:var(--purple);color:var(--purple)">
        ${icon("zap", 15)} P2P rápido: USDT ↔ Zinli
      </button>
    </div>

    <!-- ========== MOVIMIENTOS ========== -->
    <div class="section-title">Movimientos recientes</div>
    <div class="card" style="padding:6px 14px; margin-bottom: 50px;">
      ${
        recent.length
          ? recent.map((m) => renderMoveItem(m)).join("")
          : `<div style="padding:24px;text-align:center;color:var(--muted);font-size:13px">Sin movimientos aún</div>`
      }
    </div>
  `;
      }

      function renderMoveItem(m) {
        if (m.type === "transfer") {
          const from = ACCOUNTS[m.from]?.label || m.from;
          const to = ACCOUNTS[m.to]?.label || m.to;
          const isP2P =
            (m.from === "usdt" && m.to === "zinli") ||
            (m.from === "zinli" && m.to === "usdt");
          return `
      <div class="h-item">
        <div class="left">
          <div class="l1">
            <span class="${isP2P ? "tag-p2p" : "tag-swap"}">${isP2P ? icon("zap", 10, 2.6) : icon("swap", 10, 2.6)} ${isP2P ? "P2P" : "TRANSF"}</span>
            ${esc(from)} → ${esc(to)}
          </div>
          <div class="l2">${fmtDate(m.date)}</div>
        </div>
        <div class="right">
          <div class="amt">−${fMoney(m.amt)}</div>
          <div class="prof">+${fMoney(m.amtIn)}</div>
          <button class="btn ghost sm" style="margin-top:4px" onclick="undoMove('${m.id}')">${icon("undo", 11)}</button>
        </div>
      </div>`;
        }
        return `
    <div class="h-item">
      <div class="left">
        <div class="l1">${esc(m.desc)}</div>
        <div class="l2">${fmtDate(m.date)} · ${esc((m.acc || "").toUpperCase())}</div>
      </div>
      <div class="right">
        <div class="amt ${m.type === "gasto" ? "neg" : "pos"}">${m.type === "gasto" ? "−" : "+"}${fMoney(m.amt)}</div>
        <button class="btn ghost sm" style="margin-top:4px" onclick="undoMove('${m.id}')">${icon("undo", 11)}</button>
      </div>
    </div>`;
      }

      function renderHistory() {
        let rev = 0,
          prof = 0;
        hist.forEach((h) => {
          rev += +h.sell || 0;
          prof += (+h.sell || 0) - (+h.cost || 0);
        });
        const histRoi = rev > 0 ? ((prof / rev) * 100).toFixed(1) : 0;
        $("#dashGrid").innerHTML = `
    <div class="dash-card"><div class="lbl">${icon("chart", 11)} Ingresos</div><div class="val">${fMoney(rev)}</div></div>
    <div class="dash-card" style="grid-column:span 2"><div class="lbl">${icon("percentage", 11)} Ganancia total</div><div class="val pos">+${fMoney(prof)} · ${histRoi}%</div></div>`;

        const list = hist.slice().reverse();
        $("#view-history").innerHTML = `
    <button class="btn ghost block" onclick="exportToCSV()" style="margin-bottom:14px">${icon("download", 16)} Descargar reporte CSV</button>
    ${
      list.length
        ? list
            .map((h) => {
              const g = (+h.sell || 0) - (+h.cost || 0);
              const hRoi = (+h.sell || 0) > 0 ? ((g / (+h.sell || 0)) * 100).toFixed(1) : 0;
              const hasPhone = !!(
                h.clientPhone && String(h.clientPhone).replace(/\D/g, "")
              );
              return `
        <div class="card">
          <div class="row">
            <div class="thumb">${icon(h.type === "phone" ? "phone" : "plug", 20)}</div>
            <div class="info">
              <div class="title">${esc(h.name)}</div>
              <div class="sub">Cliente: ${esc(h.client || "—")}${h.imei && h.imei !== "N/A" ? " · IMEI: " + esc(h.imei) : ""}</div>

              ${
                hasPhone
                  ? `
                <div class="client-phone wa" onclick="event.stopPropagation();openWhatsAppForSale('${h.id}')" title="Abrir WhatsApp">
                  ${icon("message", 12, 2.2)} ${esc(fmtPhone(h.clientPhone))}
                </div>
                <div class="client-phone" onclick="event.stopPropagation();copyPhone('${h.id}')" title="Copiar número" style="margin-left:6px">
                  ${icon("copy", 12, 2.2)} Copiar
                </div>
              `
                  : `
                <div class="client-phone" style="cursor:default;opacity:.6">
                  ${icon("phone", 12, 2.2)} Sin número registrado
                </div>
              `
              }

              <div class="meta-row" style="margin-top:10px">
                <span>Ingreso<b>${fMoney(h.sell)}</b></span>
                <span>Ganancia<b class="pos">+${fMoney(g)} · ${hRoi}%</b></span>
                <span>Fecha<b>${fmtDate(h.date)}</b></span>
              </div>
            </div>
          </div>
          <div class="actions">
            <button class="btn primary sm" onclick="generateSaleReceipt('${h.id}')" title="Generar comprobante">${icon("file", 14)} Comprobante</button>
            <button class="btn ghost sm" onclick="openWhatsAppForSale('${h.id}')" title="WhatsApp">${icon("message", 14)} WA</button>
            <button class="btn ghost sm danger-ghost" onclick="undoSale('${h.id}')" title="Anular venta">${icon("undo", 14)} Anular</button>
          </div>
        </div>`;
            })
            .join("")
        : emptyState(
            "chart",
            "Sin ventas",
            "Aquí aparecerá el historial de todas tus ventas.",
          )
    }`;
      }

      window.generateSaleReceipt = async (id) => {
        const h = hist.find((x) => x.id === id);
        if (!h) return;
        const canvas = document.createElement("canvas");
        const scale = 2;
        canvas.width = 600 * scale;
        canvas.height = 850 * scale;
        const ctx = canvas.getContext("2d");
        ctx.scale(scale, scale);

        // Background
        ctx.fillStyle = "#F8FAFC";
        ctx.fillRect(0, 0, 600, 850);

        // Card container
        ctx.fillStyle = "#FFFFFF";
        ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
        ctx.beginPath();
        ctx.roundRect(32, 32, 536, 786, 20);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Header accent bar
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.roundRect(32, 32, 536, 110, [20, 20, 0, 0]);
        ctx.fill();

        // Header Text
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 20px Inter, sans-serif";
        ctx.fillText(settings.businessName || "NEXUS STORE", 56, 76);

        ctx.fillStyle = "#94A3B8";
        ctx.font = "12px Inter, sans-serif";
        ctx.fillText("COMPROBANTE DE VENTA & GARANTÍA OFICIAL", 56, 102);

        // Status badge / receipt ID
        ctx.fillStyle = "rgba(34, 197, 94, 0.15)";
        ctx.beginPath();
        ctx.roundRect(430, 64, 114, 28, 14);
        ctx.fill();
        ctx.fillStyle = "#22C55E";
        ctx.font = "bold 11px Inter, sans-serif";
        ctx.fillText("VERIFICADO", 450, 82);

        // Content details
        let y = 180;
        const drawRow = (label, val, isBold = false, color = "#0F172A") => {
          ctx.fillStyle = "#64748B";
          ctx.font = "12px Inter, sans-serif";
          ctx.fillText(label.toUpperCase(), 56, y);

          ctx.fillStyle = color;
          ctx.font = `${isBold ? "bold" : "600"} 15px Inter, sans-serif`;
          ctx.textAlign = "right";
          ctx.fillText(val, 544, y);
          ctx.textAlign = "left";

          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(56, y + 16);
          ctx.lineTo(544, y + 16);
          ctx.stroke();
          y += 54;
        };

        const itemModel = h.name || "Equipo / Accesorio";
        const snap = h.snapshot || {};
        const capacity = snap.capacity ? ` (${snap.capacity})` : "";
        const battery = snap.bat ? `${snap.bat}%` : (h.bat ? `${h.bat}%` : "100%");
        const imei = h.imei && h.imei !== "N/A" ? h.imei : (snap.imei || "N/A");
        const clientName = h.client || "Cliente General";
        const amountPaid = fMoney(h.sell);
        const dateStr = fmtDate(h.date);

        drawRow("Cliente", clientName);
        drawRow("Modelo", itemModel + capacity, true);
        drawRow("IMEI / S/N", imei);
        drawRow("Salud de Batería", battery);
        drawRow("Fecha de Venta", dateStr);
        drawRow("Monto Pagado", amountPaid, true, "#16A34A");

        // Warranty Box
        ctx.fillStyle = "#F1F5F9";
        ctx.beginPath();
        ctx.roundRect(56, y + 10, 488, 76, 12);
        ctx.fill();

        ctx.fillStyle = "#0F172A";
        ctx.font = "bold 13px Inter, sans-serif";
        ctx.fillText("🛡️ Garantía de 30 Días por Defectos de Fábrica", 76, y + 36);

        ctx.fillStyle = "#475569";
        ctx.font = "11.5px Inter, sans-serif";
        ctx.fillText("Válida presentando este comprobante. No cubre golpes, humedad ni daños lógicos.", 76, y + 58);

        // Footer note
        ctx.fillStyle = "#94A3B8";
        ctx.font = "11px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Gracias por su preferencia · Comprobante generado digitalmente", 300, 800);
        ctx.textAlign = "left";

        canvas.toBlob(async (blob) => {
          if (!blob) return;
          const file = new File([blob], `comprobante-${h.id}.png`, { type: "image/png" });
          const shareData = {
            title: `Comprobante ${itemModel}`,
            text: `🧾 *RECIBO DE VENTA*\nCliente: ${clientName}\nProducto: ${itemModel}\nMonto: ${amountPaid}\nFecha: ${dateStr}\n✅ Garantía 30 días.`,
            files: [file],
          };

          let shared = false;
          if (navigator.canShare && navigator.canShare(shareData)) {
            try {
              await navigator.share(shareData);
              shared = true;
              showToast("¡Comprobante compartido exitosamente!");
            } catch (err) {
              if (err.name !== "AbortError") {
                console.log("Share skipped", err);
              }
            }
          }

          if (!shared) {
            // Fallback download & WhatsApp
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `comprobante-${h.id}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast("Imagen de comprobante descargada");

            if (h.clientPhone) {
              setTimeout(() => {
                openWhatsAppForSale(h.id);
              }, 600);
            }
          }
        }, "image/png");
      };

      window.openWhatsAppForSale = (id) => {
        const h = hist.find((x) => x.id === id);
        if (!h || !h.clientPhone) return;
        const waNumber = normalizePhoneForWA(h.clientPhone);
        const itemStr =
          h.type === "phone"
            ? `📱 *${h.name}*\nIMEI: ${h.imei}`
            : `🔌 *${h.name}*`;
        const msg = (settings.waTemplate || "")
          .replace(/{cliente}/g, h.client || "")
          .replace(/{producto}/g, itemStr)
          .replace(/{precio}/g, (+h.sell).toFixed(2))
          .replace(/{fecha}/g, fmtDate(h.date));
        window.open(
          `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`,
          "_blank",
        );
      };

      window.copyPhone = async (id) => {
        const h = hist.find((x) => x.id === id);
        if (!h || !h.clientPhone) return;
        const digits = String(h.clientPhone).replace(/\D/g, "");
        try {
          await navigator.clipboard.writeText(digits);
          showToast("Número copiado · " + fmtPhone(h.clientPhone));
        } catch (e) {
          const ta = document.createElement("textarea");
          ta.value = digits;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          showToast("Número copiado · " + fmtPhone(h.clientPhone));
        }
      };

      function renderSettings() {
        $("#dashGrid").innerHTML = "";
        const isDark = settings.theme === "dark";
        $("#view-settings").innerHTML = `
    <div class="section-title">Negocio</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="editBusinessName()">
        <div class="setting-icon">${icon("box", 16)}</div>
        <div class="setting-info"><div class="st">Nombre del negocio</div><div class="ss">${esc(settings.businessName)}</div></div>
      </div>
      <div class="setting-item" onclick="editWaTemplate()">
        <div class="setting-icon">${icon("message", 16)}</div>
        <div class="setting-info"><div class="st">Plantilla de WhatsApp</div><div class="ss">Personaliza el mensaje de recibo</div></div>
      </div>
    </div>

    <div class="section-title">Tasas de cambio</div>
    <div class="card" style="padding:12px 14px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px">
        <div>
          <label style="font-size:10px;color:var(--muted);text-transform:uppercase;font-weight:700">Tasa BCV (Bs)</label>
          <input type="number" class="input sm" value="${wallet.rateBcv}" onchange="wallet.rateBcv=+this.value;saveAll();renderWallet()" step="0.01" style="margin-top:4px">
        </div>
        <div>
          <label style="font-size:10px;color:var(--muted);text-transform:uppercase;font-weight:700">Tasa P2P (Bs)</label>
          <input type="number" class="input sm" value="${wallet.rateP2P}" onchange="wallet.rateP2P=+this.value;saveAll();renderWallet()" step="0.01" style="margin-top:4px">
        </div>
      </div>
      <div>
        <label style="font-size:10px;color:var(--muted);text-transform:uppercase;font-weight:700">Tasa COP / USD</label>
        <input type="number" class="input sm" value="${wallet.rate}" onchange="wallet.rate=+this.value;saveAll();renderWallet()" step="1" style="margin-top:4px;width:100%">
      </div>
      <button class="btn primary sm" onclick="syncExchangeRates().then(()=>renderSettings())" style="width:100%;margin-top:12px">
        ${icon("refresh", 14)} Actualizar ahora
      </button>
      ${wallet.lastRateUpdate ? `<div style="font-size:10px;color:var(--faint);text-align:center;margin-top:8px">Sincronizado: ${new Date(wallet.lastRateUpdate).toLocaleString()}</div>` : ""}
    </div>

    <div class="section-title">Inventario</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="editLowStock()">
        <div class="setting-icon">${icon("alert", 16)}</div>
        <div class="setting-info"><div class="st">Alerta de stock bajo</div><div class="ss">Notificar cuando queden ${settings.lowStock} o menos</div></div>
      </div>
    </div>

    <div class="section-title">Apariencia</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="toggleTheme()">
        <div class="setting-icon">${icon(isDark ? "moon" : "sun", 16)}</div>
        <div class="setting-info"><div class="st">Tema ${isDark ? "oscuro" : "claro"}</div><div class="ss">Cambia el aspecto de la aplicación</div></div>
        <div class="switch ${isDark ? "on" : ""}"></div>
      </div>
    </div>

    <div class="section-title">Datos y respaldo</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="exportBackup()">
        <div class="setting-icon">${icon("download", 16)}</div>
        <div class="setting-info"><div class="st">Descargar respaldo JSON</div><div class="ss">Guarda todos tus datos en un archivo</div></div>
      </div>
      <div class="setting-item" onclick="importBackup()">
        <div class="setting-icon">${icon("upload", 16)}</div>
        <div class="setting-info"><div class="st">Restaurar respaldo</div><div class="ss">Carga datos desde un archivo JSON</div></div>
      </div>
      <div class="setting-item" onclick="clearAllData()">
        <div class="setting-icon" style="color:var(--red);background:var(--red-bg);border-color:transparent">${icon("trash", 16)}</div>
        <div class="setting-info"><div class="st" style="color:var(--red)">Borrar todos los datos</div><div class="ss">Esta acción no se puede deshacer</div></div>
      </div>
    </div>

    <div class="section-title">Acerca de</div>
    <div class="card" style="padding:14px">
      <div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0">
        <span style="color:var(--muted)">Versión</span><span>2.6 · Pro P2P VE</span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0">
        <span style="color:var(--muted)">Cuenta</span><span>${esc(auth.currentUser?.email || "")}</span>
      </div>
    </div>`;
      }

      function emptyState(ic, title, text) {
        return `<div class="empty"><div class="empty-ic">${icon(ic, 24, 1.7)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
      }

      function openModal(html) {
        const root = $("#modalRoot");
        root.innerHTML = `<div class="modal-content"><div class="handle"></div>${html}</div>`;
        root.classList.add("show");
        document.body.style.overflow = "hidden";
        root.onclick = (e) => {
          if (e.target === root) closeModal();
        };
      }
      function closeModal() {
        const root = $("#modalRoot");
        root.classList.add("closing");
        setTimeout(() => {
          root.classList.remove("show", "closing");
          root.innerHTML = "";
          document.body.style.overflow = "";
        }, 200);
      }
      window.closeModals = closeModal;
      function modalHeader(title) {
        return `<div class="modal-head"><h2>${esc(title)}</h2><button class="iconbtn" onclick="closeModals()">${icon("x", 18)}</button></div>`;
      }
      function confirmDialog({
        title,
        text,
        confirmLabel = "Eliminar",
        onConfirm,
      }) {
        openModal(`<div class="confirm-box"><div class="confirm-ic">${icon("alert", 24, 2)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>
    <div class="modal-foot"><button class="btn ghost" onclick="closeModals()">Cancelar</button><button class="btn danger" id="confirmOk">${esc(confirmLabel)}</button></div>`);
        $("#confirmOk").onclick = () => {
          closeModal();
          onConfirm();
        };
      }

      window.editPhone = (id) => {
        const p = phones.find((x) => x.id === id);
        if (!p) return;

        openModal(`${modalHeader("Editar equipo")}
    <form id="fPhone" class="form-grid">
      <div class="field full"><label>Modelo y capacidad</label><input class="input" name="model" required value="${esc(p.model)}"></div>
      <div class="field"><label>Capacidad (ej. 128GB)</label><input class="input" name="capacity" value="${esc(p.capacity || "")}" placeholder="128GB"></div>
      <div class="field"><label>Color</label><input class="input" name="color" value="${esc(p.color || "")}" placeholder="Negro"></div>
      <div class="field"><label>Condición estética</label>
        <select class="input" name="grade">
          <option value="Grado A+" ${p.grade === "Grado A+" ? "selected" : ""}>Grado A+</option>
          <option value="Grado A" ${p.grade === "Grado A" || !p.grade ? "selected" : ""}>Grado A</option>
          <option value="Grado B" ${p.grade === "Grado B" ? "selected" : ""}>Grado B</option>
        </select>
      </div>
      <div class="field"><label>Estado del equipo</label>
        <select class="input" name="status">
          <option value="Disponible" ${p.status === "Disponible" || !p.status ? "selected" : ""}>Disponible</option>
          <option value="En tránsito" ${p.status === "En tránsito" ? "selected" : ""}>En tránsito</option>
          <option value="En revisión" ${p.status === "En revisión" ? "selected" : ""}>En revisión</option>
          <option value="Apartado" ${p.status === "Apartado" ? "selected" : ""}>Apartado</option>
        </select>
      </div>
      <div class="field full"><label>IMEI / Serial</label><input class="input" name="imei" required value="${esc(p.imei)}"></div>
      <div class="field"><label>Batería %</label><input class="input" name="bat" type="text" inputmode="numeric" required value="${esc(p.bat)}"></div>
      <div class="field"><label>Notas</label><input class="input" name="notes" value="${esc(p.notes || "")}"></div>
      <div class="field"><label>Costo equipo (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required value="${esc(p.cost)}"></div>
      <div class="field"><label>Costo envío (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="${esc(p.ship || 0)}"></div>
      <div class="field full"><label>Costo extra repuestos/taller (USD)</label><input class="input" name="extraCost" type="text" inputmode="decimal" value="${esc(p.extraCost || 0)}" placeholder="0.00"></div>
      <div class="field">
        <label>Estado del Envío</label>
        <select class="input" name="shipStatus">
          <option value="pagado" ${p.shipStatus === "pendiente" ? "" : "selected"}>Pagado</option>
          <option value="pendiente" ${p.shipStatus === "pendiente" ? "selected" : ""}>Por cancelar</option>
        </select>
      </div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance" ${p.payMethod === "Binance" ? "selected" : ""}>Tarjeta Binance</option>
          <option value="Zinli" ${p.payMethod === "Zinli" ? "selected" : ""}>Tarjeta Zinli</option>
          <option value="Efectivo" ${p.payMethod === "Efectivo" ? "selected" : ""}>Efectivo Físico</option>
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt" ${p.payCurrency === "usdt" ? "selected" : ""}>USDT</option>
          <option value="usd" ${p.payCurrency === "usd" ? "selected" : ""}>USD ($)</option>
          <option value="zinli" ${p.payCurrency === "zinli" ? "selected" : ""}>Zinli</option>
          <option value="cop" ${p.payCurrency === "cop" ? "selected" : ""}>COP (Pesos)</option>
        </select>
      </div>
      <div class="field full"><label>Precio venta (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required value="${esc(p.price)}"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar cambios</button></div>
    </form>`);

        $("#fPhone").onsubmit = async (e) => {
          e.preventDefault();
          pushUndo("Editar equipo " + p.model);
          const fd = new FormData(e.target);

          const envioAnteriorPagado =
            p.shipStatus === "pendiente" ? 0 : parseNum(p.ship);
          const costoAnteriorTotal =
            parseNum(p.cost) + envioAnteriorPagado + parseNum(p.extraCost);

          const nuevoCostoBase = parseNum(fd.get("cost"));
          const nuevoEnvio = parseNum(fd.get("ship"));
          const nuevoExtra = parseNum(fd.get("extraCost"));
          const nuevoShipStatus = fd.get("shipStatus") || "pagado";

          const nuevoEnvioPagado =
            nuevoShipStatus === "pendiente" ? 0 : nuevoEnvio;
          const nuevoCostoTotal =
            nuevoCostoBase + nuevoEnvioPagado + nuevoExtra;

          const diferencia = nuevoCostoTotal - costoAnteriorTotal;
          const moneda = fd.get("payCurrency");

          if (
            diferencia !== 0 &&
            typeof wallet !== "undefined" &&
            wallet &&
            wallet[moneda] !== undefined
          ) {
            if (moneda === "cop") {
              const tasa = wallet.rate || 1;
              wallet.cop -= diferencia * tasa;
            } else {
              wallet[moneda] -= diferencia;
            }
          }

          Object.assign(p, {
            model: fd.get("model"),
            capacity: fd.get("capacity"),
            color: fd.get("color"),
            grade: fd.get("grade"),
            status: fd.get("status"),
            imei: fd.get("imei"),
            bat: fd.get("bat"),
            notes: fd.get("notes"),
            cost: nuevoCostoBase,
            ship: nuevoEnvio,
            extraCost: nuevoExtra,
            shipStatus: nuevoShipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
          });

          closeModal();
          await saveAll();
          showToast("Equipo actualizado y saldo ajustado", true);
        };
      };

      window.newPhone = () => {
        openModal(`${modalHeader("Nuevo equipo")}
    <form id="fPhone" class="form-grid">
      <div class="field full"><label>Modelo</label><input class="input" name="model" required placeholder="iPhone 13" autofocus></div>
      <div class="field"><label>Capacidad (ej. 128GB)</label><input class="input" name="capacity" placeholder="128GB"></div>
      <div class="field"><label>Color</label><input class="input" name="color" placeholder="Negro"></div>
      <div class="field"><label>Condición estética</label><select class="input" name="grade"><option value="Grado A+">Grado A+</option><option value="Grado A" selected>Grado A</option><option value="Grado B">Grado B</option></select></div>
      <div class="field"><label>Estado del equipo</label><select class="input" name="status"><option value="Disponible" selected>Disponible</option><option value="En tránsito">En tránsito</option><option value="En revisión">En revisión</option><option value="Apartado">Apartado</option></select></div>
      <div class="field full"><label>IMEI / Serial</label><input class="input" name="imei" required></div>
      <div class="field"><label>Batería %</label><input class="input" name="bat" type="text" inputmode="numeric" required placeholder="100"></div>
      <div class="field"><label>Notas</label><input class="input" name="notes" placeholder="Opcional"></div>
      <div class="field"><label>Costo equipo (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="field"><label>Costo envío (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="0.00" placeholder="0.00"></div>
      <div class="field full"><label>Costo extra repuestos/taller (USD)</label><input class="input" name="extraCost" type="text" inputmode="decimal" value="0.00" placeholder="0.00"></div>
      <div class="field">
  <label>Estado del Envío</label>
  <select class="input" name="shipStatus">
    <option value="pagado">Pagado</option>
    <option value="pendiente">Por cancelar</option>
  </select>
</div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance">Tarjeta Binance</option>
          <option value="Zinli">Tarjeta Zinli</option>
          <option value="Efectivo">Efectivo Físico</option>
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt">USDT</option>
          <option value="usd">USD ($)</option>
          <option value="zinli">Zinli</option>
          <option value="cop">COP (Pesos)</option>
        </select>
      </div>
      <div class="field full"><label>Precio venta (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar equipo</button></div>
    </form>`);

        $("#fPhone").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const cost = parseNum(fd.get("cost"));
          const ship = parseNum(fd.get("ship"));
          const shipStatus = fd.get("shipStatus") || "pagado";
          // Si el envío está pendiente, no sale ese dinero de la caja
          const extraCost = parseNum(fd.get("extraCost"));
          const totalGasto = cost + (shipStatus === "pagado" ? ship : 0) + extraCost;
          const moneda = fd.get("payCurrency");

          pushUndo("Agregar equipo " + fd.get("model"));

          if (
            typeof wallet !== "undefined" &&
            wallet &&
            wallet[moneda] !== undefined
          ) {
            if (moneda === "cop") {
              const tasa = wallet.rate || 1;
              wallet.cop -= totalGasto * tasa;
            } else {
              wallet[moneda] -= totalGasto;
            }
          }

          const item = {
            id: typeof uid === "function" ? uid() : Date.now().toString(),
            model: fd.get("model"),
            imei: fd.get("imei"),
            bat: fd.get("bat"),
            notes: fd.get("notes"),
            capacity: fd.get("capacity") || "",
            color: fd.get("color") || "",
            grade: fd.get("grade") || "Grado A",
            status: fd.get("status") || "Disponible",
            cost: cost,
            ship: ship,
            extraCost: extraCost,
            shipStatus: shipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
            date: new Date().toISOString(),
          };

          // REGISTRAR COMPRA EN MOVIMIENTOS RECIENTES (CAJA)
          if (typeof movs !== "undefined") {
            movs.push({
              id: typeof uid === "function" ? uid() : Date.now().toString(),
              type: "gasto",
              cat: "Compra Equipo",
              desc: "Compra equipo: " + item.model,
              amt: totalGasto > 0 ? totalGasto : cost,
              amount: totalGasto > 0 ? totalGasto : cost,
              acc: moneda,
              currency: moneda,
              rate: moneda === "cop" ? wallet.rate : 1, // Tasa del momento
              itemId: item.id,
              itemType: "phone",
              isNewProduct: true,
              date: new Date().toISOString(),
            });
          }

          phones.push(item);
          closeModal();
          await saveAll();
          showToast("Equipo registrado y dinero descontado de caja", true);
        };
      };

      window.editAcc = (id) => {
        const a = acc.find((x) => x.id === id);
        if (!a) return;

        openModal(`${modalHeader("Editar accesorio")}
    <form id="fAcc" class="form-grid">
      <div class="field full"><label>Nombre</label><input class="input" name="name" required value="${esc(a.name)}"></div>
     <div class="field full"><label>Cantidad en stock</label><input class="input" name="qty" type="text" inputmode="numeric" required value="${esc(a.qty)}"></div>
      <div class="field"><label>Costo unitario (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required value="${esc(a.cost)}"></div>
     <div class="field"><label>Costo envío total (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="${esc(a.ship || 0)}"></div>
      <div class="field">
  <label>Estado del Envío</label>
  <select class="input" name="shipStatus">
    <option value="pagado" ${a.shipStatus === "pendiente" ? "" : "selected"}>Pagado</option>
    <option value="pendiente" ${a.shipStatus === "pendiente" ? "selected" : ""}>Por cancelar</option>
  </select>
</div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance" ${a.payMethod === "Binance" ? "selected" : ""}>Tarjeta Binance</option>
          <option value="Zinli" ${a.payMethod === "Zinli" ? "selected" : ""}>Tarjeta Zinli</option>
          <option value="Efectivo" ${a.payMethod === "Efectivo" ? "selected" : ""}>Efectivo Físico</option>
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt" ${a.payCurrency === "usdt" ? "selected" : ""}>USDT</option>
          <option value="usd" ${a.payCurrency === "usd" ? "selected" : ""}>USD ($)</option>
          <option value="zinli" ${a.payCurrency === "zinli" ? "selected" : ""}>Zinli</option>
          <option value="cop" ${a.payCurrency === "cop" ? "selected" : ""}>COP (Pesos)</option>
        </select>
      </div>
      <div class="field full"><label>Precio venta unitario (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required value="${esc(a.price)}"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar cambios</button></div>
    </form>`);

        $("#fAcc").onsubmit = async (e) => {
          e.preventDefault();
          pushUndo("Editar accesorio " + a.name);
          const fd = new FormData(e.target);

          // Calcular diferencias para devolver o quitar saldo si cambian costos/cantidades
          // Evaluar el dinero que realmente salió de la caja anteriormente
          const qtyAnterior = parseNum(a.qty);
          const costoAnterior = parseNum(a.cost);
          const envioAnteriorPagado =
            a.shipStatus === "pendiente" ? 0 : parseNum(a.ship);
          const costoAnteriorTotal =
            costoAnterior * qtyAnterior + envioAnteriorPagado;

          const nuevaQty = parseNum(fd.get("qty"));
          const nuevoCostoUnitario = parseNum(fd.get("cost"));
          const nuevoEnvio = parseNum(fd.get("ship"));
          const nuevoShipStatus = fd.get("shipStatus") || "pagado";

          // Evaluar el dinero que debe salir de la caja con los nuevos datos
          const nuevoEnvioPagado =
            nuevoShipStatus === "pendiente" ? 0 : nuevoEnvio;
          const nuevoCostoTotal =
            nuevoCostoUnitario * nuevaQty + nuevoEnvioPagado;

          const diferencia = nuevoCostoTotal - costoAnteriorTotal;
          const moneda = fd.get("payCurrency");

          if (
            diferencia !== 0 &&
            typeof wallet !== "undefined" &&
            wallet &&
            wallet[moneda] !== undefined
          ) {
            if (moneda === "cop") {
              const tasa = wallet.rate || 1;
              wallet.cop -= diferencia * tasa;
            } else {
              wallet[moneda] -= diferencia;
            }
          }

          Object.assign(a, {
            name: fd.get("name"),
            qty: nuevaQty,
            cost: nuevoCostoUnitario,
            ship: nuevoEnvio,
            shipStatus: nuevoShipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
          });

          closeModal();
          await saveAll();
          showToast("Accesorio actualizado y saldo ajustado", true);
        };
      };
      window.newAcc = () => {
        openModal(`${modalHeader("Nuevo accesorio")}
    <form id="fAcc" class="form-grid">
      <div class="field full"><label>Nombre</label><input class="input" name="name" required placeholder="Funda iPhone 13" autofocus></div>
      <div class="field full"><label>Cantidad en stock</label><input class="input" name="qty" type="text" inputmode="numeric" required placeholder="10"></div>
      <div class="field"><label>Costo unitario (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="field"><label>Costo envío total (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="0.00"></div>
      <div class="field">
  <label>Estado del Envío</label>
  <select class="input" name="shipStatus">
    <option value="pagado">Pagado</option>
    <option value="pendiente">Por cancelar</option>
  </select>
</div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance">Tarjeta Binance</option>
          <option value="Zinli">Tarjeta Zinli</option>
          <option value="Efectivo">Efectivo Físico</option>
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt">USDT</option>
          <option value="usd">USD ($)</option>
          <option value="zinli">Zinli</option>
          <option value="cop">COP (Pesos)</option>
        </select>
      </div>
      <div class="field full"><label>Precio venta unitario (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar accesorio</button></div>
    </form>`);

        $("#fAcc").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const qty = parseNum(fd.get("qty"));
          const cost = parseNum(fd.get("cost"));
          const ship = parseNum(fd.get("ship"));
          const shipStatus = fd.get("shipStatus") || "pagado";

          // Si el envío está pendiente, no sale ese dinero de la caja
          const envioPagado = shipStatus === "pendiente" ? 0 : ship;
          const totalGasto = cost * qty + envioPagado;
          const moneda = fd.get("payCurrency");

          pushUndo("Agregar accesorio " + fd.get("name"));

          if (
            typeof wallet !== "undefined" &&
            wallet &&
            wallet[moneda] !== undefined
          ) {
            if (moneda === "cop") {
              const tasa = wallet.rate || 1;
              wallet.cop -= totalGasto * tasa;
            } else {
              wallet[moneda] -= totalGasto;
            }
          }

          const item = {
            id: typeof uid === "function" ? uid() : Date.now().toString(),
            name: fd.get("name"),
            qty: qty,
            cost: cost,
            ship: ship,
            shipStatus: shipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
            date: new Date().toISOString(),
          };

          // REGISTRAR COMPRA EN MOVIMIENTOS RECIENTES (CAJA)
          if (typeof movs !== "undefined") {
            movs.push({
              id: typeof uid === "function" ? uid() : Date.now().toString(),
              type: "gasto",
              cat: "Compra Accesorio",
              desc: "Compra accesorio: " + item.name + " (x" + item.qty + ")",
              amt: totalGasto > 0 ? totalGasto : cost * qty,
              amount: totalGasto > 0 ? totalGasto : cost * qty,
              acc: moneda,
              currency: moneda,
              rate: moneda === "cop" ? wallet.rate : 1, // Tasa del momento
              itemId: item.id,
              itemType: "acc",
              isNewProduct: true,
              date: new Date().toISOString(),
            });
          }

          acc.push(item);
          closeModal();
          await saveAll();
          showToast("Accesorio registrado y dinero descontado", true);
        };
      };

      window.prepSell = (type, id) => {
        const item =
          type === "phone"
            ? phones.find((x) => x.id === id)
            : acc.find((x) => x.id === id);
        if (!item) return;
        if (type === "acc" && item.qty <= 0) {
          showToast("Sin stock disponible");
          return;
        }
        pendingSale = { type, id };

        const isAcc = type === "acc";
        const maxQty = isAcc ? item.qty : 1;

        openModal(`${modalHeader("Confirmar venta")}
    <div style="padding:12px;background:var(--surface-2);border-radius:10px;margin-bottom:16px">
      <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;font-weight:600">Producto</div>
      <div style="font-size:15px;font-weight:600;margin-top:2px">${esc(item.model || item.name)}</div>
      ${type === "phone" ? `<div style="font-size:12px;color:var(--muted);margin-top:2px">IMEI: ${esc(item.imei)}</div>` : ""}
    </div>
    <form id="fSell" class="form-grid">
      <div class="field full"><label>Nombre del cliente</label><input class="input" name="client" required placeholder="Juan Pérez" autofocus></div>
      <div class="field full">
        <label>WhatsApp del cliente</label>
        <input class="input" name="phone" type="tel" required placeholder="0412-1234567">
        <small style="font-size:11px;color:var(--faint);margin-top:4px;display:block">
          Puedes escribirlo como 0412-1234567, 4121234567 o +58412…
        </small>
      </div>
      ${
        isAcc
          ? `
      <div class="field">
        <label>Cantidad (Stock: ${maxQty})</label>
        <input class="input" name="qty" id="sellQty" type="number" min="1" max="${maxQty}" value="1" required>
      </div>
      <div class="field"><label>Precio unitario / final (USD)</label><input class="input" name="price" id="sellPrice" type="text" inputmode="decimal" required value="${esc(item.price)}"></div>
      `
          : `
      <div class="field full"><label>Precio final (USD)</label><input class="input" name="price" id="sellPrice" type="text" inputmode="decimal" required value="${esc(item.price)}"></div>
      `
      }

      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <label style="margin-bottom:0">Método de pago / Cuenta</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;font-weight:600;color:var(--accent)">
            <input type="checkbox" id="mixedToggle" style="width:16px;height:16px;accent-color:var(--accent)"> Pago mixto (2 cuentas)
          </label>
        </div>
        
        <div id="singleAccountWrap">
          <select class="input" name="account" id="sellAccount" onchange="handleSellAccountChange()">
            <option value="usd">Efectivo USD</option>
            <option value="usdt">USDT</option>
            <option value="zinli">Zinli</option>
            <option value="cop">Efectivo COP</option>
            <option value="mercantil">Mercantil Bs</option>
            <option value="bdv">Bco Venezuela Bs</option>
            <option value="bs_cash">Efectivo Bs</option>
          </select>
        </div>

        <div id="mixedAccountsWrap" style="display:none;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;margin-top:8px">
          <div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:8px">Divide el cobro total en dos cuentas:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
            <div>
              <label style="font-size:10.5px">Cuenta 1</label>
              <select class="input" name="acc1" id="mixAcc1" style="height:38px" onchange="calcMixedTotals()">
                <option value="usd">Efectivo USD</option>
                <option value="usdt">USDT</option>
                <option value="zinli">Zinli</option>
                <option value="cop">Efectivo COP</option>
                <option value="mercantil">Mercantil Bs</option>
                <option value="bdv">Bco Venezuela Bs</option>
                <option value="bs_cash">Efectivo Bs</option>
              </select>
            </div>
            <div>
              <label style="font-size:10.5px">Monto Parte 1 (USD)</label>
              <input class="input" name="amt1" id="mixAmt1" type="text" inputmode="decimal" value="0.00" style="height:38px" oninput="calcMixedTotals()">
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div>
              <label style="font-size:10.5px">Cuenta 2</label>
              <select class="input" name="acc2" id="mixAcc2" style="height:38px" onchange="calcMixedTotals()">
                <option value="mercantil" selected>Mercantil Bs</option>
                <option value="usd">Efectivo USD</option>
                <option value="usdt">USDT</option>
                <option value="zinli">Zinli</option>
                <option value="cop">Efectivo COP</option>
                <option value="bdv">Bco Venezuela Bs</option>
                <option value="bs_cash">Efectivo Bs</option>
              </select>
            </div>
            <div>
              <label style="font-size:10.5px">Monto Parte 2 (USD)</label>
              <input class="input" name="amt2" id="mixAmt2" type="text" inputmode="decimal" value="0.00" style="height:38px" oninput="calcMixedTotals()">
            </div>
          </div>
        </div>

        <div id="bsRateWrap" style="display:none;margin-top:8px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px">
          <label style="font-size:11px;color:var(--muted);text-transform:uppercase;font-weight:600">Liquidar Bolívares a:</label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px">
            <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;cursor:pointer">
              <input type="radio" name="bsRateType" value="bcv" checked onchange="updateBsCalculations()"> Tasa BCV (${fNum(wallet.rateBcv || 0)} Bs)
            </label>
            <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;cursor:pointer">
              <input type="radio" name="bsRateType" value="p2p" onchange="updateBsCalculations()"> Tasa Binance P2P (${fNum(wallet.rateP2P || 0)} Bs)
            </label>
          </div>
          <div id="bsExactOutput" style="font-size:13.5px;font-weight:700;color:var(--green);margin-top:6px"></div>
        </div>
      </div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn green">${icon("message", 15)} Vender y enviar recibo</button></div>
    </form>`);
        window.handleSellAccountChange = () => {
          const accVal = $("#sellAccount").value;
          const isBs = ["mercantil", "bdv", "bs_cash"].includes(accVal);
          const bsWrap = $("#bsRateWrap");
          bsWrap.style.display = isBs ? "block" : "none";
          if (isBs) updateBsCalculations();
        };

        window.updateBsCalculations = () => {
          const priceVal = parseNum($("#sellPrice")?.value || item.price);
          const rateType =
            document.querySelector('input[name="bsRateType"]:checked')?.value ||
            "bcv";
          const rateVal =
            rateType === "bcv" ? wallet.rateBcv || 0 : wallet.rateP2P || 0;
          const totalBs = priceVal * rateVal;
          const outEl = $("#bsExactOutput");
          if (outEl) {
            outEl.textContent = `Monto exacto a transferir: ${fNum(totalBs)} Bs (Tasa: ${fNum(rateVal)})`;
          }
        };

        window.calcMixedTotals = () => {
          const total = parseNum($("#sellPrice")?.value || item.price);
          const a1 = parseNum($("#mixAmt1")?.value || 0);
          const rem = Math.max(0, total - a1);
          if ($("#mixAmt2") && document.activeElement !== $("#mixAmt2")) {
            $("#mixAmt2").value = rem.toFixed(2);
          }
        };

        $("#sellPrice")?.addEventListener("input", () => {
          if ($("#bsRateWrap").style.display === "block")
            updateBsCalculations();
          if ($("#mixedToggle").checked) calcMixedTotals();
        });

        $("#mixedToggle")?.addEventListener("change", (e) => {
          const isMixed = e.target.checked;
          $("#singleAccountWrap").style.display = isMixed ? "none" : "block";
          $("#mixedAccountsWrap").style.display = isMixed ? "block" : "none";
          $("#bsRateWrap").style.display = "none";
          if (isMixed) {
            const total = parseNum($("#sellPrice")?.value || item.price);
            $("#mixAmt1").value = (total / 2).toFixed(2);
            $("#mixAmt2").value = (total / 2).toFixed(2);
          } else {
            handleSellAccountChange();
          }
        });

        handleSellAccountChange();
        $("#fSell").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const client = fd.get("client");
          const phone = fd.get("phone");
          const price = parseNum(fd.get("price"));
          const isMixed = $("#mixedToggle")?.checked;

          if (isMixed) {
            const acc1 = fd.get("acc1");
            const amt1 = parseNum(fd.get("amt1"));
            const acc2 = fd.get("acc2");
            const amt2 = parseNum(fd.get("amt2"));
            if (Math.abs(amt1 + amt2 - price) > 0.05) {
              showToast("La suma de las partes debe ser igual al precio final");
              return;
            }
            if (acc1 === acc2) {
              showToast("Elige dos cuentas distintas para pago mixto");
              return;
            }
          }

          let qtySold = 1;
          if (isAcc) {
            qtySold = parseInt(fd.get("qty") || 1);
            if (qtySold > item.qty) {
              showToast("La cantidad no puede superar el stock disponible");
              return;
            }
          }

          pushUndo("Venta · " + (item.model || item.name));

          let saleItemStr = "";

          if (type === "phone") {
            hist.push({
              id: uid(),
              type: "phone",
              name: item.model,
              imei: item.imei,
              client,
              clientPhone: phone,
              cost: item.cost,
              ship: item.ship,
              shipStatus: item.shipStatus,
              sell: price,
              isMixed,
              account: isMixed ? "mixed" : fd.get("account"),
              account1: isMixed ? fd.get("acc1") : null,
              amount1: isMixed ? parseNum(fd.get("amt1")) : null,
              account2: isMixed ? fd.get("acc2") : null,
              amount2: isMixed ? parseNum(fd.get("amt2")) : null,
              bsRateType: !isMixed ? fd.get("bsRateType") : null,
              rate: !isMixed && fd.get("account") === "cop" ? wallet.rate : 1,
              date: new Date().toISOString(),
              snapshot: JSON.parse(JSON.stringify(item)),
            });
            saleItemStr = `📱 *${item.model}*\nIMEI: ${item.imei}`;
            phones = phones.filter((x) => x.id !== item.id);
          } else {
            hist.push({
              id: uid(),
              type: "acc",
              name: item.name,
              imei: "N/A",
              client,
              clientPhone: phone,
              cost: item.cost,
              ship: item.ship,
              shipStatus: item.shipStatus,
              qtySold,
              sell: price,
              isMixed,
              account: isMixed ? "mixed" : fd.get("account"),
              account1: isMixed ? fd.get("acc1") : null,
              amount1: isMixed ? parseNum(fd.get("amt1")) : null,
              account2: isMixed ? fd.get("acc2") : null,
              amount2: isMixed ? parseNum(fd.get("amt2")) : null,
              bsRateType: !isMixed ? fd.get("bsRateType") : null,
              rate: !isMixed && fd.get("account") === "cop" ? wallet.rate : 1,
              date: new Date().toISOString(),
              snapshot: JSON.parse(JSON.stringify(item)),
            });
            saleItemStr = `🔌 *${item.name}* (x${qtySold})`;
            item.qty -= qtySold;
          }

          const processCredit = (accKey, usdAmount, bsRateChoice) => {
            const isBs = ["mercantil", "bdv", "bs_cash"].includes(accKey);
            if (isBs) {
              const rate =
                bsRateChoice === "p2p"
                  ? wallet.rateP2P || 1
                  : wallet.rateBcv || 1;
              const bsAmt = usdAmount * rate;
              wallet[accKey] += bsAmt;
              movs.push({
                id: uid(),
                type: "ingreso",
                cat: "Venta",
                desc: `Venta ${item.model || item.name} (${accKey.toUpperCase()} @ ${bsRateChoice.toUpperCase()})`,
                amt: usdAmount,
                amount: usdAmount,
                bsAmt,
                acc: accKey,
                currency: accKey,
                date: new Date().toISOString(),
              });
            } else if (accKey === "cop") {
              wallet.cop += usdAmount * (wallet.rate || 1);
              movs.push({
                id: uid(),
                type: "ingreso",
                cat: "Venta",
                desc: `Venta ${item.model || item.name} (COP)`,
                amt: usdAmount,
                amount: usdAmount,
                acc: "cop",
                currency: "cop",
                date: new Date().toISOString(),
              });
            } else {
              wallet[accKey] += usdAmount;
              movs.push({
                id: uid(),
                type: "ingreso",
                cat: "Venta",
                desc: `Venta ${item.model || item.name} (${accKey.toUpperCase()})`,
                amt: usdAmount,
                amount: usdAmount,
                acc: accKey,
                currency: accKey,
                date: new Date().toISOString(),
              });
            }
          };

          if (isMixed) {
            const acc1 = fd.get("acc1");
            const amt1 = parseNum(fd.get("amt1"));
            const acc2 = fd.get("acc2");
            const amt2 = parseNum(fd.get("amt2"));
            if (amt1 > 0) processCredit(acc1, amt1, "bcv");
            if (amt2 > 0) processCredit(acc2, amt2, "bcv");
          } else {
            const account = fd.get("account");
            const bsRateType = fd.get("bsRateType");
            processCredit(account, price, bsRateType);
          }

          closeModal();
          await saveAll();
          showToast("Venta registrada · " + (item.model || item.name), true);

          const waNumber = normalizePhoneForWA(phone);
          const msg = (settings.waTemplate || "")
            .replace(/{cliente}/g, client)
            .replace(/{producto}/g, saleItemStr)
            .replace(/{precio}/g, price.toFixed(2))
            .replace(/{fecha}/g, fmtDate(new Date()));
          window.open(
            `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`,
            "_blank",
          );
        };
      };

      window.newWalletMove = () => {
        openModal(`${modalHeader("Movimiento de caja")}
    <form id="fWallet" class="form-grid">
      <div class="field full"><label>Tipo de movimiento</label>
        <select class="input" name="type"><option value="add">Ingreso extra</option><option value="sub">Gasto operativo</option></select>
      </div>
      <div class="field full"><label>Descripción</label><input class="input" name="desc" required placeholder="Pasajes, publicidad, etc." autofocus></div>
      <div class="field"><label>Cuenta</label>
        <select class="input" name="account"><option value="usd">Efectivo USD</option><option value="cop">Efectivo COP</option><option value="usdt">USDT</option><option value="zinli">Zinli</option></select>
      </div>
      <div class="field"><label>Monto</label><input class="input" name="amount" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Registrar</button></div>
    </form>`);
        $("#fWallet").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const type = fd.get("type"),
            desc = fd.get("desc"),
            account = fd.get("account"),
            amount = parseNum(fd.get("amount"));
          pushUndo((type === "sub" ? "Gasto · " : "Ingreso · ") + desc);
          if (type === "sub") wallet[account] -= amount;
          else wallet[account] += amount;
          movs.push({
            id: uid(),
            type: type === "sub" ? "gasto" : "ingreso",
            desc,
            amt: amount,
            acc: account,
            date: new Date().toISOString(),
          });
          closeModal();
          await saveAll();
          showToast("Movimiento registrado", true);
        };
      };

      function accountOptions(selected, exclude) {
        return Object.entries(ACCOUNTS)
          .map(
            ([k, v]) =>
              `<option value="${k}" ${k === selected ? "selected" : ""} ${k === exclude ? "disabled" : ""}>${v.label}</option>`,
          )
          .join("");
      }
      window.newTransfer = (fromPreset, toPreset) => {
        const from = fromPreset || "usd";
        const to = toPreset || "usdt";

        openModal(`${modalHeader("Transferir entre cuentas")}
    <form id="fTransfer">
      <div class="swap-wrap">
        <div class="field" style="margin-bottom:0">
          <label>Desde</label>
          <select class="input" name="from" id="fromAcc">${accountOptions(from)}</select>
        </div>
        <button type="button" class="swap-mid" id="swapBtn" title="Intercambiar">${icon("swapH", 16, 2.2)}</button>
        <div class="field" style="margin-bottom:0">
          <label>Hacia</label>
          <select class="input" name="to" id="toAcc">${accountOptions(to)}</select>
        </div>
      </div>

      <div class="field" style="margin-top:14px">
        <label>Monto a transferir</label>
        <input class="input" name="amount" id="tAmount" type="number" step="0.01" min="0" required placeholder="0.00" autofocus>
        <div id="availInfo" style="font-size:11.5px;color:var(--muted);margin-top:6px"></div>
      </div>

      <div class="convert-box" id="convertBox">
        <div class="lbl">Recibirás</div>
        <div class="out" id="convOut">$0.00</div>
        <div class="rate" id="convRate">—</div>
      </div>

      <div class="modal-foot">
        <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
        <button type="submit" class="btn primary" id="transferSubmit">${icon("swap", 15)} Transferir</button>
      </div>
    </form>`);

        const refresh = () => {
          const fromK = $("#fromAcc").value;
          const toK = $("#toAcc").value;
          const amt = +$("#tAmount").value || 0;
          const r = calcConvert(fromK, toK, amt);
          const outTxt =
            toK === "cop" ? fMoney(r.out, "$") + " COP" : fMoney(r.out);
          $("#convOut").textContent = outTxt;
          $("#convRate").textContent = r.rateLabel || "—";
          const box = $("#convertBox");
          const btn = $("#transferSubmit");
          if (r.isP2P) {
            box.classList.add("p2p");
            btn.className = "btn";
            btn.style.background = "var(--purple)";
            btn.style.color = "#fff";
            btn.innerHTML = `${icon("zap", 15)} Transferir P2P`;
          } else {
            box.classList.remove("p2p");
            btn.className = "btn primary";
            btn.style.background = "";
            btn.style.color = "";
            btn.innerHTML = `${icon("swap", 15)} Transferir`;
          }
          const avail = wallet[fromK] || 0;
          const suf = fromK === "cop" ? " COP" : " USD";
          $("#availInfo").innerHTML =
            `Disponible: <b style="color:var(--text)">${fMoney(avail, "$")}${suf}</b>` +
            (amt > avail
              ? ` · <span style="color:var(--red)">Saldo insuficiente</span>`
              : "");
        };

        $("#fromAcc").onchange = refresh;
        $("#toAcc").onchange = refresh;
        $("#tAmount").oninput = refresh;
        $("#swapBtn").onclick = () => {
          const a = $("#fromAcc").value,
            b = $("#toAcc").value;
          $("#fromAcc").value = b;
          $("#toAcc").value = a;
          refresh();
        };
        refresh();

        $("#fTransfer").onsubmit = async (e) => {
          e.preventDefault();
          const fromK = $("#fromAcc").value;
          const toK = $("#toAcc").value;
          const amt = +$("#tAmount").value;
          if (fromK === toK) {
            showToast("Elige cuentas diferentes");
            return;
          }
          if (!amt || amt <= 0) {
            showToast("Monto inválido");
            return;
          }
          if (amt > (wallet[fromK] || 0)) {
            showToast("Saldo insuficiente en " + ACCOUNTS[fromK].label);
            return;
          }
          const r = calcConvert(fromK, toK, amt);
          const isP2P = r.isP2P;
          pushUndo(
            `Transferir ${ACCOUNTS[fromK].label} → ${ACCOUNTS[toK].label}`,
          );
          wallet[fromK] -= amt;
          wallet[toK] += r.out;
          movs.push({
            id: uid(),
            type: "transfer",
            from: fromK,
            to: toK,
            amt: amt,
            amtIn: r.out,
            desc: `${ACCOUNTS[fromK].label} → ${ACCOUNTS[toK].label}`,
            acc: fromK,
            date: new Date().toISOString(),
          });
          closeModal();
          await saveAll();
          const outTxt =
            toK === "cop" ? fMoney(r.out, "$") + " COP" : fMoney(r.out);
          showToast(`${isP2P ? "P2P · " : ""}${fMoney(amt)} → ${outTxt}`, true);
        };
      };

      window.modStock = async (id, delta) => {
        const a = acc.find((x) => x.id === id);
        if (!a) return;
        if (a.qty + delta < 0) return;

        pushUndo("Stock · " + a.name);

        // 1. Aplicar el cambio a la cantidad del inventario
        a.qty += delta;

        // 2. Ajuste de dinero en caja según la moneda seleccionada
        const moneda = a.payCurrency || "usd";
        const costoUnidad = parseNum(a.cost);

        if (
          costoUnidad > 0 &&
          typeof wallet !== "undefined" &&
          wallet &&
          wallet[moneda] !== undefined
        ) {
          if (delta > 0) {
            // Si aumentas stock (+1), descuenta el costo de la caja
            if (moneda === "cop")
              wallet.cop -= costoUnidad * (wallet.rate || 1);
            else wallet[moneda] -= costoUnidad;
          } else if (delta < 0) {
            // Si reduces stock (-1), devuelve el costo a la caja
            if (moneda === "cop")
              wallet.cop += costoUnidad * (wallet.rate || 1);
            else wallet[moneda] += costoUnidad;
          }
        }

        // 3. Registrar en Movimientos Recientes guardando la cantidad modificada (qtyChange)
        if (costoUnidad > 0 && typeof movs !== "undefined") {
          movs.push({
            id: typeof uid === "function" ? uid() : Date.now().toString(),
            type: delta > 0 ? "gasto" : "ingreso",
            cat: "Ajuste Stock",
            desc:
              "Ajuste stock " + (delta > 0 ? "+" : "") + delta + ": " + a.name,
            amt: costoUnidad * Math.abs(delta),
            amount: costoUnidad * Math.abs(delta),
            acc: moneda,
            currency: moneda,
            itemId: a.id, // ID del producto vinculado
            itemType: "acc", // Tipo de producto
            qtyChange: delta, // <--- Guarda las unidades sumadas/restadas (+1 o -1)
            date: new Date().toISOString(),
          });
        }

        await saveAll();
        if (typeof renderAll === "function") renderAll();
        else {
          if (typeof renderAcc === "function") renderAcc();
          if (typeof renderWallet === "function") renderWallet();
        }

        showToast(
          delta > 0
            ? "Stock aumentado y costo descontado"
            : "Stock reducido y dinero devuelto a caja",
          true,
        );
      };
      window.payShip = (type, id) => {
        const isPhone = type === "phone";
        const item = isPhone
          ? phones.find((x) => x.id === id)
          : acc.find((x) => x.id === id);
        if (!item || item.shipStatus !== "pendiente") return;

        const name = item.model || item.name;
        const shipCost = parseNum(item.ship);
        if (shipCost <= 0) return showToast("El costo de envío es $0", false);
        const moneda = item.payCurrency || "usd";

        confirmDialog({
          title: "¿Pagar envío de " + name + "?",
          text:
            "Se descontarán " +
            fMoney(shipCost) +
            " (" +
            moneda.toUpperCase() +
            ") de tu caja.",
          confirmLabel: "Sí, pagar envío",
          onConfirm: async () => {
            pushUndo("Pagar envío · " + name);

            if (wallet && wallet[moneda] !== undefined) {
              if (moneda === "cop") wallet.cop -= shipCost * (wallet.rate || 1);
              else wallet[moneda] -= shipCost;
            }

            item.shipStatus = "pagado";

            if (typeof movs !== "undefined") {
              movs.push({
                id: typeof uid === "function" ? uid() : Date.now().toString(),
                type: "gasto",
                cat: "Envío",
                desc: "Pago envío pendiente: " + name,
                amt: shipCost,
                amount: shipCost,
                acc: moneda,
                currency: moneda,
                itemId: item.id, // <--- Guarda ID del producto
                itemType: type, // <--- Guarda 'phone' o 'acc'
                date: new Date().toISOString(),
              });
            }

            await saveAll();
            if (typeof renderAll === "function") renderAll();
            else {
              if (typeof renderPhones === "function") renderPhones();
              if (typeof renderAcc === "function") renderAcc();
              if (typeof renderWallet === "function") renderWallet();
            }
            showToast("Envío de " + name + " pagado", true);
          },
        });
      };

      window.confirmDelete = (type, id) => {
        const isPhone = type === "phone";
        const item = isPhone
          ? phones.find((x) => x.id === id)
          : acc.find((x) => x.id === id);
        if (!item) return;
        const name = item.model || item.name;

        confirmDialog({
          title: "¿Eliminar " + name + "?",
          text: "Se eliminará del inventario y el costo se reembolsará a la caja.",
          confirmLabel: "Sí, eliminar",
          onConfirm: async () => {
            pushUndo("Eliminar " + name);

            const moneda = item.payCurrency || "usd";
            let totalDevolver = 0;

            if (wallet && wallet[moneda] !== undefined) {
              const envioPagado =
                item.shipStatus === "pendiente" ? 0 : parseNum(item.ship);
              totalDevolver = isPhone
                ? parseNum(item.cost) + envioPagado
                : parseNum(item.cost) * parseNum(item.qty) + envioPagado;

              if (moneda === "cop")
                wallet.cop += totalDevolver * (wallet.rate || 1);
              else wallet[moneda] += totalDevolver;
            }

            if (isPhone) phones = phones.filter((x) => x.id !== id);
            else acc = acc.filter((x) => x.id !== id);

            // Registrar movimiento de reintegro en Caja
            if (totalDevolver > 0 && typeof movs !== "undefined") {
              movs.push({
                id: typeof uid === "function" ? uid() : Date.now().toString(),
                type: "ingreso",
                cat: "Reintegro",
                desc: "Reintegro por eliminación: " + name,
                amt: totalDevolver,
                amount: totalDevolver,
                acc: moneda,
                currency: moneda,
                date: new Date().toISOString(),
              });
            }

            await saveAll();
            if (typeof renderAll === "function") renderAll();
            else {
              if (typeof renderPhones === "function") renderPhones();
              if (typeof renderAcc === "function") renderAcc();
              if (typeof renderWallet === "function") renderWallet();
            }
            showToast("Eliminado y dinero devuelto a caja", true);
          },
        });
      };
      window.undoSale = (id) => {
        const sale = hist.find((h) => h.id === id);
        if (!sale) return;
        confirmDialog({
          title: "¿Anular esta venta?",
          text: "El producto volverá al inventario y el dinero se restará de la caja.",
          confirmLabel: "Anular venta",
          onConfirm: async () => {
            pushUndo("Anular venta · " + sale.name);
            hist = hist.filter((h) => h.id !== id);

            if (sale.type === "phone") {
              if (sale.snapshot) {
                phones.push(sale.snapshot);
              } else {
                phones.push({
                  id: uid(),
                  model: sale.name,
                  imei: sale.imei,
                  bat: 100,
                  notes: "Restaurado de venta anulada (Sin Snapshot)",
                  cost: sale.cost,
                  price: sale.sell,
                  date: new Date().toISOString(),
                });
              }
            } else {
              const qtyToReturn = sale.qtySold || 1;
              const a =
                sale.snapshot && sale.snapshot.id
                  ? acc.find((x) => x.id === sale.snapshot.id)
                  : acc.find((x) => x.name === sale.name);
              if (a) a.qty += qtyToReturn;
              else if (sale.snapshot) {
                const snapCopy = JSON.parse(JSON.stringify(sale.snapshot));
                snapCopy.qty = qtyToReturn;
                acc.push(snapCopy);
              }
            }

            // Revertir dinero de cuentas
            const revertCredit = (accKey, usdAmount, bsRateChoice) => {
              const isBs = ["mercantil", "bdv", "bs_cash"].includes(accKey);
              if (isBs) {
                const rate =
                  bsRateChoice === "p2p"
                    ? wallet.rateP2P || 1
                    : wallet.rateBcv || 1;
                const bsAmt = usdAmount * rate;
                wallet[accKey] -= bsAmt;
              } else if (accKey === "cop") {
                wallet.cop -= usdAmount * (sale.rate || wallet.rate || 1);
              } else if (accKey && wallet[accKey] !== undefined) {
                wallet[accKey] -= usdAmount;
              }
            };

            if (sale.isMixed) {
              if (sale.account1 && sale.amount1)
                revertCredit(sale.account1, sale.amount1, "bcv");
              if (sale.account2 && sale.amount2)
                revertCredit(sale.account2, sale.amount2, "bcv");
            } else {
              const tasa =
                sale.rate || (sale.account === "cop" ? wallet.rate : 1);
              const isBs = ["mercantil", "bdv", "bs_cash"].includes(
                sale.account,
              );
              if (isBs) {
                const rate =
                  sale.bsRateType === "p2p"
                    ? wallet.rateP2P || 1
                    : wallet.rateBcv || 1;
                wallet[sale.account] -= sale.sell * rate;
              } else if (sale.account === "cop") {
                wallet.cop -= sale.sell * tasa;
              } else if (sale.account && wallet[sale.account] !== undefined) {
                wallet[sale.account] -= sale.sell;
              }
            }

            await saveAll();
            showToast("Venta anulada · " + sale.name, true);
          },
        });
      };

      window.undoMove = (id) => {
        const m = movs.find((x) => x.id === id);
        if (!m) return;
        const isTransfer = m.type === "transfer";

        confirmDialog({
          title: isTransfer
            ? "¿Revertir esta transferencia?"
            : "¿Eliminar este movimiento?",
          text: isTransfer
            ? "Se devolverá el dinero a la cuenta origen."
            : "Se revertirá el cambio en la caja y se ajustará el inventario.",
          confirmLabel: "Sí, revertir",
          onConfirm: async () => {
            pushUndo("Revertir movimiento");

            // 1. Revertir dinero en la caja
            if (isTransfer) {
              wallet[m.from] += m.amt;
              wallet[m.to] -= m.amtIn;
            } else {
              const tasa = m.rate || 1;
              // Si el monto guardado es pequeño y la cuenta es COP, probablemente es USD que debe ser convertido.
              // Si m.rate existe, confiamos en él. Si no, usamos wallet.rate pero con precaución.
              let amountToRevert = m.amt;
              if (m.acc === "cop" && amountToRevert < 100000) {
                amountToRevert = amountToRevert * tasa;
              }

              if (m.type === "gasto") {
                wallet[m.acc] += amountToRevert;
              } else {
                wallet[m.acc] -= amountToRevert;
              }
            }

            // 2. SI FUE CREACIÓN/COMPRA DE UN PRODUCTO NUEVO -> ELIMINAR DEL INVENTARIO
            if (
              m.isNewProduct ||
              m.cat === "Compra Equipo" ||
              m.cat === "Compra Accesorio"
            ) {
              if (m.itemType === "phone" || m.cat === "Compra Equipo") {
                if (m.itemId)
                  phones = phones.filter(
                    (p) => String(p.id) !== String(m.itemId),
                  );
                else phones = phones.filter((p) => !m.desc.includes(p.model)); // Fallback
              } else {
                if (m.itemId)
                  acc = acc.filter((a) => String(a.id) !== String(m.itemId));
                else acc = acc.filter((a) => !m.desc.includes(a.name)); // Fallback
              }
            }
            // 3. SI FUE UN AJUSTE DE STOCK -> RESTAURAR CANTIDAD
            else if (m.itemId) {
              let item = (m.itemType === "phone" ? phones : acc).find(
                (x) => String(x.id) === String(m.itemId),
              );
              if (item) {
                const cant = m.qtyChange || 1;
                if (m.type === "gasto") {
                  item.qty = Math.max(0, (item.qty || 0) - cant);
                } else if (m.type === "ingreso" && m.cat === "Ajuste Stock") {
                  item.qty = (item.qty || 0) + cant;
                }
              }
            }

            // 4. RESTAURAR ESTADO DE ENVÍO SI APLICA
            if (m.cat === "Envío" && m.itemId) {
              const item =
                phones.find((x) => String(x.id) === String(m.itemId)) ||
                acc.find((x) => String(x.id) === String(m.itemId));
              if (item) item.shipStatus = "pendiente";
            }

            // 5. Eliminar movimiento y guardar
            const _revMov = movs.find((x) => x.id === id);
            if (_revMov && (_revMov.cat === "Apartado" || (_revMov.desc || "").startsWith("Abono Apartado"))) {
              const _apPhone = phones.find((x) => (_revMov.itemId && x.id === _revMov.itemId) || (x.status === "Apartado" && (_revMov.desc || "").includes(x.model)));
              if (_apPhone) {
                _apPhone.status = "Disponible";
                delete _apPhone.apartadoClient;
                delete _apPhone.apartadoPhone;
                delete _apPhone.apartadoDeadline;
                delete _apPhone.apartadoAbono;
                delete _apPhone.apartadoAccount;
              }
            }
            movs = movs.filter((x) => x.id !== id);
            await saveAll();

            if (typeof renderAll === "function") renderAll();
            else {
              if (typeof renderPhones === "function") renderPhones();
              if (typeof renderAcc === "function") renderAcc();
              if (typeof renderWallet === "function") renderWallet();
            }

            showToast("Movimiento revertido e inventario actualizado", true);
          },
        });
      };
      window.resendReceipt = (id) => {
        const h = hist.find((x) => x.id === id);
        if (!h) return;
        let rawPhone = h.clientPhone || "";
        if (!rawPhone) {
          const input = prompt("Número de WhatsApp (con código de país):", "");
          if (!input) return;
          rawPhone = input;
        }
        const waNumber = normalizePhoneForWA(rawPhone);
        const itemStr =
          h.type === "phone"
            ? `📱 *${h.name}*\nIMEI: ${h.imei}`
            : `🔌 *${h.name}*`;
        const msg = (settings.waTemplate || "")
          .replace(/{cliente}/g, h.client || "")
          .replace(/{producto}/g, itemStr)
          .replace(/{precio}/g, (+h.sell).toFixed(2))
          .replace(/{fecha}/g, fmtDate(h.date));
        window.open(
          `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`,
          "_blank",
        );
      };

      window.handleFab = () => {
        if (currentTab === "phones") newPhone();
        else if (currentTab === "acc") newAcc();
        else if (currentTab === "wallet") newWalletMove();
      };

      window.openSettings = () => switchTab("settings");
      window.toggleTheme = async () => {
        settings.theme = settings.theme === "dark" ? "light" : "dark";
        applyTheme();
        await saveAll();
      };
      window.editBusinessName = async () => {
        const name = prompt("Nombre del negocio:", settings.businessName);
        if (name && name.trim()) {
          settings.businessName = name.trim();
          await saveAll();
          showToast("Nombre actualizado");
        }
      };
      window.editLowStock = async () => {
        const n = prompt(
          "Avisar cuando el stock sea menor o igual a:",
          settings.lowStock,
        );
        if (n && !isNaN(+n)) {
          settings.lowStock = Math.max(1, parseInt(n));
          await saveAll();
          showToast("Alerta ajustada a " + settings.lowStock);
        }
      };
      window.editWaTemplate = async () => {
        const t = prompt(
          "Plantilla WhatsApp. Variables: {cliente} {producto} {precio} {fecha}",
          settings.waTemplate,
        );
        if (t && t.trim()) {
          settings.waTemplate = t;
          await saveAll();
          showToast("Plantilla actualizada");
        }
      };
      window.updateBcvRate = async () => {
        const r = prompt("Tasa BCV (Bs por 1 USD):", wallet.rateBcv || "");
        if (r && +r > 0) {
          wallet.rateBcv = +r;
          await saveAll();
          showToast("Tasa BCV actualizada a " + r + " Bs");
        }
      };
      window.updateP2PRate = async () => {
        const r = prompt(
          "Tasa Binance P2P (Bs por 1 USD):",
          wallet.rateP2P || "",
        );
        if (r && +r > 0) {
          wallet.rateP2P = +r;
          await saveAll();
          showToast("Tasa Binance P2P actualizada a " + r + " Bs");
        }
      };

      window.exportBackup = () => {
        const data = { phones, acc, hist, movs, wallet, settings };
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `respaldo-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Respaldo descargado");
      };
      window.importBackup = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".json,application/json";
        input.onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const data = JSON.parse(await file.text());
            pushUndo("Restaurar respaldo");
            if (Array.isArray(data.phones)) phones = data.phones;
            if (Array.isArray(data.acc)) acc = data.acc;
            if (Array.isArray(data.hist)) hist = data.hist;
            if (Array.isArray(data.movs)) movs = data.movs;
            if (data.wallet) wallet = Object.assign(wallet, data.wallet);
            if (data.settings)
              settings = Object.assign(settings, data.settings);
            applyTheme();
            await saveAll();
            showToast("Respaldo restaurado correctamente", true);
          } catch (err) {
            alert("El archivo no es un respaldo válido.");
          }
        };
        input.click();
      };
      window.clearAllData = () => {
        confirmDialog({
          title: "¿Borrar TODOS los datos?",
          text: "Se eliminarán equipos, accesorios, ventas, movimientos y saldos. Esta acción no se puede deshacer.",
          confirmLabel: "Borrar todo",
          onConfirm: async () => {
            pushUndo("Borrar todos los datos");
            phones = [];
            acc = [];
            hist = [];
            movs = [];
            wallet = {
              usd: 0,
              cop: 0,
              usdt: 0,
              zinli: 0,
              rate: wallet.rate,
              usdtZinli: wallet.usdtZinli,
            };
            await saveAll();
            showToast("Datos eliminados", true);
          },
        });
      };

      window.exportToCSV = () => {
        let csv =
          "Cliente,WhatsApp,Producto,IMEI,Costo (USD),Venta (USD),Ganancia (USD),Cuenta,Fecha\n";
        hist.forEach((h) => {
          const g = (+h.sell || 0) - (+h.cost || 0);
          const phone = h.clientPhone ? normalizePhoneForWA(h.clientPhone) : "";
          csv += `"${(h.client || "").replace(/"/g, '""')}","${phone}","${(h.name || "").replace(/"/g, '""')}","${h.imei || ""}",${h.cost},${h.sell},${g},${h.account || ""},"${fmtDate(h.date)}"\n`;
        });
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `ventas-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Reporte CSV descargado");
      };

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeModal();
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === "z" &&
          !e.shiftKey
        ) {
          e.preventDefault();
          undoLast();
        }
        if (
          e.key === "/" &&
          !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
        ) {
          e.preventDefault();
          if (currentTab === "phones" || currentTab === "acc")
            $("#searchInput")?.focus();
        }
      });

if ("serviceWorker" in navigator) { window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {})); }
