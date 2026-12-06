# 📱 Plan de trabajo — Versión Móvil AGROPOLY BFA

> Plan ejecutivo para construir la versión móvil del juego (Android + iOS) **una vez completada la afinación de la versión web**.
> Estrategia: **PWA primero** (gratis, rápida) → **Capacitor wrapper** (presencia en App Store / Play Store).

---

## 0. Pre-requisitos (antes de arrancar)

Validar que la versión web esté estable. Bloquean el inicio del plan móvil:

- [ ] **0.1** Versión web desplegada en producción (URL pública HTTPS) — requerido para PWA install
- [ ] **0.2** `ADMIN_PASSWORD` cambiado en producción (no usar default `agropoly-bfa-2026`)
- [ ] **0.3** Contenido de Historias del Campo validado por BFA (`pendingReview: false` en las 6 mascotas)
- [ ] **0.4** Bug list de la versión web en cero o triaged
- [ ] **0.5** Decisión BFA: ¿queremos solo PWA, o también stores oficiales?
- [ ] **0.6** Si stores: confirmar **presupuesto Apple Developer ($99/año)** y **Google Play ($25 una sola vez)**
- [ ] **0.7** Si iOS: asegurar acceso a **Mac físico o servicio cloud build** (EAS Build / Codemagic ~$30/mes)

**Duración fase 0**: 1 semana (depende de coordinación con BFA, no de código).

---

## Fase 1 — PWA pulida y promocionada

**Objetivo**: que cualquier usuario con iPhone o Android pueda instalar AGROPOLY en su pantalla de inicio en 3 toques, sin tienda.

**Duración estimada**: 2-3 días de dev.

### 1.1 Auditoría PWA actual

- [ ] **1.1.1** Correr Lighthouse PWA audit en el sitio publicado, target ≥ 90/100
- [ ] **1.1.2** Verificar manifest.webmanifest expuesto correctamente, con todos los iconos (192, 512, maskable)
- [ ] **1.1.3** Confirmar service worker registrado y cacheo offline funcional para shell + assets críticos
- [ ] **1.1.4** Validar PWA install prompt en Chrome Android (debe aparecer automáticamente)
- [ ] **1.1.5** Validar instalación manual en Safari iOS (Compartir → Agregar a pantalla inicio)

### 1.2 Banner de instalación

- [ ] **1.2.1** Componente `<InstallPromptBanner />` que detecte `beforeinstallprompt` event (Android)
- [ ] **1.2.2** Modal/toast con instrucciones para iOS (Safari no dispara el evento — hay que enseñar manualmente)
- [ ] **1.2.3** Persistir "no mostrar de nuevo" en localStorage por 30 días si el usuario descarta
- [ ] **1.2.4** Trigger inteligente: mostrar después de la primera partida completada, no al inicio (no molestar)
- [ ] **1.2.5** Tracking en analytics: `pwa_install_prompted`, `pwa_install_accepted`, `pwa_install_dismissed`

### 1.3 Optimizaciones bundle para 3G/4G

- [ ] **1.3.1** Análisis bundle con `vite-bundle-visualizer`, identificar top 10 dependencias por tamaño
- [ ] **1.3.2** Lazy-load Three.js / Rapier en route `/game` (ya parcial — completar)
- [ ] **1.3.3** Lazy-load Recharts solo en `/dashboard`
- [ ] **1.3.4** Lazy-load GSAP solo en `StoryIntro` mount
- [ ] **1.3.5** Comprimir `logo-bfa.png` y `widget-bfa.png` con `oxipng` (mantener calidad visual)
- [ ] **1.3.6** Verificar gzip/brotli compression habilitado en el hosting estático
- [ ] **1.3.7** Target: first-paint < 2s en 4G, interactive < 5s

### 1.4 Touch UX

- [ ] **1.4.1** Auditoría touch targets — todos los botones ≥ 44×44px (Apple HIG) o 48×48px (Material)
- [ ] **1.4.2** Eliminar hover-only interactions, reemplazar por tap variants
- [ ] **1.4.3** Gestures pinch-to-zoom en el tablero 3D (opcional pero deseable)
- [ ] **1.4.4** Test exhaustivo de scroll en `/dashboard`, `/historias`, `/admin/historias` en mobile
- [ ] **1.4.5** Confirmar que el keyboard mobile no rompe layout en formularios (`InstallSteps`, login admin, lobby name input)

### 1.5 Performance 3D mobile

- [ ] **1.5.1** Detectar device tier (`navigator.hardwareConcurrency`, GPU info) y bajar calidad automáticamente:
  - Low tier (≤4 cores): desactivar Bloom, SMAA, partículas ambientales
  - Mid tier: mantener postproc pero limitar `dpr` a 1.5
  - High tier: full quality
- [ ] **1.5.2** Reducir cantidad de partículas en `AmbientParticles` para mobile
- [ ] **1.5.3** Probar Rapier dice en device real low-end — si lag, fallback a animación CSS 2D
- [ ] **1.5.4** Target: ≥ 30 fps sostenido en Pixel 6a / iPhone SE 2020

### 1.6 Testing en devices reales

- [ ] **1.6.1** iPhone — al menos 1 modelo reciente (iPhone 13+) y 1 viejo (iPhone SE / 11)
- [ ] **1.6.2** Android — al menos 1 gama alta (Samsung S21+, Pixel 7+), 1 gama media (Moto G), 1 gama baja
- [ ] **1.6.3** Tablet — iPad y Android tablet (layout responsive en landscape)
- [ ] **1.6.4** Validar funcionalidad: dados Rapier, narración Web Speech, multijugador Colyseus, instalación PWA
- [ ] **1.6.5** Reportar issues device-specific en GitHub issues

### 1.7 Entregable Fase 1

- ✅ PWA instalable con prompt elegante en Android, instrucciones claras en iOS
- ✅ Bundle web ≤ 500 KB gzipped en first load
- ✅ ≥ 30 fps en dispositivos media-baja
- ✅ Testing OK en al menos 6 devices físicos
- ✅ Documentación de install en `INSTALL.md` (sección "Instalación mobile")

**Después de Fase 1, BFA ya puede usar el juego en talleres rurales sin nada más.**

---

## Fase 2 — Wrapper Capacitor (Android)

**Objetivo**: tener APK distribuible en Play Store.
**Por qué Android primero**: Centroamérica es ~85% Android, build desde Windows, sin Mac required.

**Duración estimada**: 2 días de dev + 5-7 días de review Google Play.

### 2.1 Setup Capacitor

- [ ] **2.1.1** Instalar Capacitor en `apps/web`: `pnpm add @capacitor/core @capacitor/cli @capacitor/android`
- [ ] **2.1.2** `npx cap init "AGROPOLY BFA" "sv.gob.bfa.agropoly"`
- [ ] **2.1.3** Configurar `capacitor.config.ts` con:
  - `webDir: 'dist'` (output Vite)
  - `server.androidScheme: 'https'`
  - `backgroundColor: '#0D2B14'` (BFA dark)
- [ ] **2.1.4** `npx cap add android` — genera `android/` directory
- [ ] **2.1.5** Build de prueba: `pnpm build && npx cap sync android && npx cap open android`

### 2.2 Configuración Android Studio

- [ ] **2.2.1** Instalar Android Studio + SDK 34+ + JDK 17+
- [ ] **2.2.2** Configurar `android/app/build.gradle` con:
  - `applicationId "sv.gob.bfa.agropoly"`
  - `versionCode 1`, `versionName "1.0.0"`
  - `minSdkVersion 26` (Android 8.0 — cubre 95% de devices activos en 2026)
  - `targetSdkVersion 34`
- [ ] **2.2.3** Generar keystore de firma (`agropoly-release.keystore`) — **guardar password en bóveda BFA**
- [ ] **2.2.4** Configurar `signingConfigs` en gradle para release builds
- [ ] **2.2.5** Build de release: `cd android && ./gradlew bundleRelease` → `app-release.aab`

### 2.3 Assets nativos Android

- [ ] **2.3.1** Iconos adaptativos (foreground + background) generados desde `widget-bfa.png` — usar [icon-kitchen.netlify.app](https://icon-kitchen.netlify.app)
  - `mipmap-hdpi`, `mipmap-xhdpi`, `mipmap-xxhdpi`, `mipmap-xxxhdpi`, `mipmap-xxxxhdpi`
- [ ] **2.3.2** Splash screen con logo BFA — usar [capacitor-splash-generator](https://github.com/ionic-team/capacitor-assets)
- [ ] **2.3.3** Status bar con color BFA verde oscuro `#0D2B14`
- [ ] **2.3.4** Configurar `android/app/src/main/AndroidManifest.xml`:
  - Orientación: `portrait` (locked) o `unspecified`
  - Permisos mínimos: solo `INTERNET` (Colyseus + API)
  - **Sin permisos sensibles** (no cámara, no ubicación, no contactos)

### 2.4 Plugins Capacitor necesarios

- [ ] **2.4.1** `@capacitor/splash-screen` — control del splash duration
- [ ] **2.4.2** `@capacitor/status-bar` — color y estilo de status bar
- [ ] **2.4.3** `@capacitor/keyboard` — manejo del teclado virtual (resize layout)
- [ ] **2.4.4** `@capacitor/network` — detectar offline para mostrar UI apropiado
- [ ] **2.4.5** `@capacitor/share` — botón "Compartí AGROPOLY" en el splash (viral mechanic)
- [ ] **2.4.6** `@capacitor/app` — detectar back button Android para navegar correctamente
- [ ] **2.4.7** Opcional: `@capacitor/preferences` — usar en lugar de localStorage (más confiable nativo)

### 2.5 Testing en device físico Android

- [ ] **2.5.1** Habilitar USB debugging en device de prueba
- [ ] **2.5.2** Instalar APK debug: `npx cap run android`
- [ ] **2.5.3** Smoke tests:
  - Splash → splash → menú principal
  - Iniciar partida → Story Intro completo
  - Lanzar dados → física Rapier OK → token mueve
  - Comprar propiedad → balance baja → billete arriba
  - Cerrar app → reabrir → estado conservado (PWA cache)
  - Modo offline parcial (sin internet) → mensaje claro
- [ ] **2.5.4** Performance profiling con Android Studio Profiler:
  - FPS sostenido durante partida ≥ 30
  - Memory < 250 MB
  - APK size < 50 MB

### 2.6 Cuenta Google Play + publicación

- [ ] **2.6.1** Crear cuenta Google Play Developer ($25 único, una sola vez)
- [ ] **2.6.2** Crear app en Play Console
  - Nombre: "AGROPOLY BFA"
  - Categoría: Educación + Juegos / Casual
  - Descripción corta (80 chars): "Aprendé educación financiera con el juego BFA"
  - Descripción larga (4000 chars): copy aprobado por marketing BFA
  - Tags: educativo, BFA, El Salvador, agropecuario, financiero
- [ ] **2.6.3** Assets store listing:
  - Icono 512×512
  - Feature graphic 1024×500
  - Screenshots phone (mínimo 2, recomendado 8) — capturar partida, intro, dashboard, historias
  - Screenshots tablet (opcional)
  - Video promocional 30s (opcional, alta conversión)
- [ ] **2.6.4** Content rating: completar cuestionario IARC (apto todo público)
- [ ] **2.6.5** Privacy policy URL (legal BFA debe redactar y publicar)
- [ ] **2.6.6** Target audience: 9-19 años + adultos
- [ ] **2.6.7** Subir `app-release.aab` a internal testing track
- [ ] **2.6.8** Smoke test del internal release con cuenta tester
- [ ] **2.6.9** Promover a closed testing → production
- [ ] **2.6.10** **Review Google Play**: 1-7 días típicamente

### 2.7 Entregable Fase 2

- ✅ APK Android distribuible vía Google Play
- ✅ Aprobada y publicada en Play Store con listing institucional BFA
- ✅ Versión instalada en al menos 3 devices Android internos BFA
- ✅ Plan de updates (siguiente release) con `versionCode` incremental

---

## Fase 3 — Build iOS (App Store)

**Objetivo**: distribución en App Store de Apple.
**Duración estimada**: 3 días dev + 7-14 días review Apple.
**Pre-requisito**: Mac físico **O** cuenta EAS Build / Codemagic.

### 3.1 Setup iOS

- [ ] **3.1.1** Instalar Xcode 15+ en Mac (o configurar EAS Build cloud)
- [ ] **3.1.2** `pnpm add @capacitor/ios` y `npx cap add ios`
- [ ] **3.1.3** Inscripción Apple Developer Program ($99/año, cuenta BFA institucional)
- [ ] **3.1.4** Generar certificados: Development + Distribution + Push (si se usaran)
- [ ] **3.1.5** Crear App ID `sv.gob.bfa.agropoly` en Apple Developer Portal
- [ ] **3.1.6** Provisioning profiles: Development + App Store

### 3.2 Configuración Xcode

- [ ] **3.2.1** Abrir `ios/App/App.xcworkspace`
- [ ] **3.2.2** Bundle identifier: `sv.gob.bfa.agropoly`
- [ ] **3.2.3** Display name: "AGROPOLY BFA"
- [ ] **3.2.4** Version: 1.0.0, Build: 1
- [ ] **3.2.5** Deployment target: iOS 14.0 (cubre 95% de iPhones activos en 2026)
- [ ] **3.2.6** Capabilities mínimas — solo "Background Modes: Audio" si se quiere música en segundo plano
- [ ] **3.2.7** Signing con cuenta Developer BFA

### 3.3 Assets nativos iOS

- [ ] **3.3.1** AppIcon set (todos los tamaños: 20pt, 29pt, 40pt, 60pt, 76pt, 83.5pt, 1024pt marketing) generados desde `widget-bfa.png`
- [ ] **3.3.2** Launch screen storyboard con logo BFA centrado sobre fondo `#0D2B14`
- [ ] **3.3.3** Confirmar Info.plist con:
  - `NSAppTransportSecurity` permitiendo el dominio del server (HTTPS)
  - `UIRequiresFullScreen` = true para fullscreen game
  - `UISupportedInterfaceOrientations` = solo portrait (o ambas si layout lo soporta)

### 3.4 Testing en iPhone físico

- [ ] **3.4.1** Conectar iPhone con cable, trust developer cert
- [ ] **3.4.2** Run en device desde Xcode (NO simulador — el simulador no testea Rapier física fielmente)
- [ ] **3.4.3** Mismo smoke test que Fase 2.5
- [ ] **3.4.4** Validar Web Speech en Safari iOS — voces en español disponibles
- [ ] **3.4.5** TestFlight: subir build → invitar testers BFA → recolectar feedback

### 3.5 App Store Connect

- [ ] **3.5.1** Crear app en App Store Connect
- [ ] **3.5.2** Listing en español: nombre, subtítulo (30 chars), descripción (4000 chars), keywords (100 chars)
- [ ] **3.5.3** Screenshots **obligatorios**: iPhone 6.7" (1290×2796) + iPhone 6.5" (1242×2688) + iPad Pro 12.9" (2048×2732)
- [ ] **3.5.4** App preview video (opcional, alta conversión)
- [ ] **3.5.5** Privacy nutrition label: declarar qué datos colectamos (analytics, sessions) — ser **muy preciso**
- [ ] **3.5.6** Age rating: 4+ probable
- [ ] **3.5.7** Categoría: Educación primaria, Juegos secundaria
- [ ] **3.5.8** Submit for review

### 3.6 Apple Review — preparación para rechazos comunes

- [ ] **3.6.1** Tener listo **demo account** si se requiere login (no aplica si admin es solo para BFA interno — explicarlo en review notes)
- [ ] **3.6.2** Explicar en review notes que el `/admin/historias` es para uso interno BFA, no función end-user
- [ ] **3.6.3** Anticipar guideline 4.2 (mínima funcionalidad) — destacar contenido educativo único, no "solo wrapper de web"
- [ ] **3.6.4** Anticipar guideline 2.5.1 (APIs privadas) — Capacitor no usa, OK
- [ ] **3.6.5** Si rechazan, responder en máx 24h con fix o explicación

### 3.7 Entregable Fase 3

- ✅ App publicada en App Store con presencia institucional BFA
- ✅ Instalada en iPhones internos BFA
- ✅ TestFlight activo para nuevas versiones

---

## Fase 4 — Optimizaciones post-lanzamiento

**Cuando ambas stores publiquen, agregar features que requieren versión nativa.**

**Duración**: continuo, en sprints separados según prioridad.

### 4.1 Notificaciones push (opcional)

- [ ] **4.1.1** `@capacitor/push-notifications` + Firebase Cloud Messaging (Android) + APNs (iOS)
- [ ] **4.1.2** Backend endpoint para registrar device tokens
- [ ] **4.1.3** Triggers: "¡Vení a jugar el torneo del sábado!", "Tu logro está cerca", "Nueva historia disponible"
- [ ] **4.1.4** Permisos opt-in respetuosos, no spam

### 4.2 Compartir resultado de partida

> La tarjeta compartible web se construye en la **Fase 5, Bloque 2**; aquí solo se conecta con `@capacitor/share`.

- [ ] **4.2.1** Al ganar, botón "Compartí tu victoria" usando `@capacitor/share`
- [ ] **4.2.2** Genera imagen del resultado (canvas API) con logo BFA + stats
- [ ] **4.2.3** Comparte por WhatsApp, Telegram, social

### 4.3 Modo offline mejorado

- [ ] **4.3.1** Modo solo offline-first (partidas con AI sin server)
- [ ] **4.3.2** Sync de resultados cuando vuelva la conexión
- [ ] **4.3.3** Cache de Historias del Campo descargado en primer launch

### 4.4 Analytics nativo

- [ ] **4.4.1** Firebase Analytics o Plausible para tracking de uso (con consentimiento GDPR-style)
- [ ] **4.4.2** Eventos: instalación, primera partida, retención D1/D7/D30, capítulos de historia vistos
- [ ] **4.4.3** Dashboard BFA con métricas mensuales

### 4.5 Soporte offline de PWA

- [ ] **4.5.1** Mejorar service worker para cachear más assets críticos
- [ ] **4.5.2** Mostrar UI clara cuando no hay conexión (en lugar de error genérico)
- [ ] **4.5.3** Cola de actions para sincronizar al volver online (analytics)

---

## Fase 5 — Experiencia de juego (dinámica, efectos, sonido, escenografía, viralidad)

**Objetivo**: que AGROPOLY sea más dinámico, ameno y compartible **sin tocar reglas, precios, rentas, tablero ni identidad BFA**.

**Duración**: por bloques independientes (1 bloque = 1 rama = 1 PR). Se puede detener o reordenar después de cualquier bloque.

**Origen**: propuesta de mejoras del 2026-12-05 (aprobada por Juan). Referencias: juice/game feel, tarjeta de resultado tipo Wordle, demos de turnos de Colyseus.

### 5.0 Reglas de oro (aplican a TODOS los bloques)

- [ ] **R1** No se modifica `packages/game-engine` ni las reglas. Si un bloque lo necesita, se separa y pasa por aprobación BFA (ver Bloque 9).
- [ ] **R2** Regla de los 3 feedbacks (`AGROPOLY_CONTEXT.md` §10): cada evento nuevo = visual + audio + voz (la voz nunca bloquea la UI).
- [ ] **R3** Todo efecto se puede apagar (Ajustes) y respeta `prefers-reduced-motion`. Sin efectos "por defecto agresivos".
- [ ] **R4** Paleta, tipografías, mascotas y moneda (ƒ) del manual BFA. Tono institucional, apto 9–19 años.
- [ ] **R5** Sin mecánicas de azar con recompensa (tragamonedas, cajas sorpresa, "casi ganas") ni castigo por faltar un día. Las recompensas son por aprender.
- [ ] **R6** Offline primero: nada nuevo depende de CDN ni de red para funcionar. Los assets nuevos van al precache.
- [ ] **R7** Presupuesto de peso: **+1.5 MB máximo en total** sobre el precache actual (~6.6 MB). Cada bloque reporta su aporte.
- [ ] **R8** Rendimiento: en dispositivos de gama baja (tier "low") los efectos se reducen automáticamente. No bajar de ~30 fps en el tablero.
- [ ] **R9** Selector específico de Zustand, materiales/geometrías 3D en `useMemo`, sin `any` (convenciones APEX).

### 5.1 Definición de "terminado" por bloque

- [ ] `pnpm build` + `pnpm typecheck` + `pnpm lint` + `pnpm test` en verde (incluye `gameStore.sim.test.ts`: las 30 partidas simuladas no cambian).
- [ ] Tests nuevos para la lógica pura del bloque (vitest).
- [ ] Prueba con Playwright (smoke + escenario del bloque) y prueba offline (red cortada).
- [ ] Peso medido (R7) y nota de rendimiento (R8) en la descripción del PR.
- [ ] Evento de analytics nuevo cuando aplique (`lib/analytics.ts`), sin datos personales.
- [ ] Revisión visual en celular real (Android) antes de fusionar.

---

### Bloque 1 — Cimientos + vibración + variación de sonidos  *(~6 h)*  ✅ HECHO (2026-12-05, rama `feat/fase5-bloque1`)

Base que usan todos los demás y las dos mejoras de mayor impacto por menor costo.

- [x] **1.1** `lib/fx-settings.ts` (Zustand + localStorage): `haptics`, `shake`, `particles`, `ambience`, `quality`. `resolveFx()` combina ajustes + gama + "reducir movimiento" (apaga sacudida y partículas).
- [x] **1.2** `lib/device-tier.ts`: gama baja/media/alta a partir de memoria, núcleos y ahorro de datos. **No mide FPS** (se mide en el Bloque 3, cuando haya efectos que ajustar).
- [x] **1.3** `lib/haptics.ts`: `navigator.vibrate` con patrón por evento (sin soporte en iOS: no hace nada). Va acoplado a los sonidos de `sfx`, así cubre todos los puntos del juego sin tocar cada pantalla.
- [x] **1.4** ~~`lib/fx.ts` (punto único `fx.event`)~~ **Pasa al Bloque 3**: hoy no habría quién lo use (los efectos visuales aún no existen) y quedaría código muerto. Se crea cuando llegue el primer efecto visual.
- [x] **1.5** Variación en `lib/sfx.ts` (`lib/sfx-wrap.ts`): ±4 % de tono y ±8 % de volumen **por reproducción**, no por nota, para que acordes y arpegios no se desafinen.
- [x] **1.6** Botón ✨ en el HUD (`FxSettingsButton`): vibración y calidad (Auto/Alta/Baja). Cada bloque siguiente agrega su fila.

**Resultado**: 25 pruebas nuevas (`lib/fx.test.ts`), +6 KiB al precache, sin cambios en las reglas ni en las 30 partidas simuladas. Probado en Chrome (celular y escritorio): vibra al lanzar dados, se apaga desde el panel, el ajuste persiste tras recargar.
**Nota**: sonidos sin vibración a propósito: pasos (`step`), clic y voces de mascotas.

---

### Bloque 2 — Tarjeta de resultado compartible  *(~8 h)*  ✅ HECHO (2026-12-05, rama `feat/fase5-bloque2`)

Mayor retorno para BFA: cada partida terminada puede convertirse en difusión.

- [x] **2.1** `lib/share-card-render.ts`: imagen 1200×628 dibujada con Canvas en el navegador (sin servidor): titular, patrimonio, hasta 4 jugadores con barra relativa y propiedades, lo aprendido, logo BFA, paleta oficial. El título usa la Playfair Display local (no depende de Google Fonts); DM Sans y Space Mono usan la caché de Google Fonts y, si no están, el tipo del sistema.
- [x] **2.2** Texto alterno en emojis (`🥇 Ana · ƒ5,200 …`) con enlace; es autodescriptivo, así que también sirve como descripción de la imagen.
- [x] **2.3** Botón "📤 Compartir resultado" en `VictoryScreen.tsx`: Web Share API con archivo → solo texto → descarga de la imagen + texto copiado. Mensajes con `aria-live`.
- [x] **2.4** Accesibilidad: el texto compartido describe el resultado completo (ganador, lugares y montos).
- [x] **2.5** Analytics: `share_card_generated` y `share_card_shared` (método), sin nombres ni identificadores.
- [x] **2.6** Para Fase 4.2: en la app nativa se reutiliza `buildShareCardModel` + `renderShareCard` y solo cambia el envío (`@capacitor/share`).

**Decisiones**:
- **JPEG 92 % en lugar de PNG**: ~106 KB contra ~730 KB con el mismo aspecto; mejor para datos móviles. WhatsApp recomprime igual.
- Quien comparte aparece marcado "(yo)"; si perdió, el titular dice quién ganó y en qué lugar terminó. El ganador siempre va primero.
- La tarjeta muestra los apodos que ya se ven en la pantalla de victoria; el jugador la comparte voluntariamente.

**Resultado**: 23 pruebas nuevas (`lib/share-card.test.ts`), +8.6 KiB al precache (el dibujo va en un módulo que se carga solo al compartir y también queda en el precache). Probado en Chrome (Pixel 5 y escritorio): comparte la imagen con la hoja nativa simulada, funciona con la red cortada una vez cargado el módulo, y en escritorio sin Web Share descarga la imagen y copia el texto.
**No probado**: compartir real a WhatsApp desde un teléfono Android (se simuló la hoja de compartir).
**Pendiente BFA**: aprobar el texto institucional de la tarjeta y la URL pública que mostrará (hoy usa el dominio donde se juega; depende del Pre-requisito 0.1).

---

### Bloque 3 — Juice visual (sacudida, partículas, contador)  *(~8 h)*  ✅ HECHO

- [x] **3.1** Sacudida corta (0.22–0.5 s) en rayo, pérdida grande del jugador humano (≥ ƒ200) y quiebra. Intensidad según monto (`lossShakeIntensity`). **Desviación:** se sacude el contenedor del tablero (Web Animations API), no la cámara 3D: es más barato y no toca la escena.
- [x] **3.2** Partículas: los efectos HTML que ya existían (compra, INICIO, Riesgo, fuegos, confeti) ahora respetan Ajustes (cantidad 1 / 0.4 / 0). Compra: hojas 🌿🌽☕ en vez de humo. **Desviación:** no se duplicó en 3D (instanciado); sería peso extra sin ganancia visible.
- [x] **3.3** `AnimatedFomentos`: contador que sube/baja en 700 ms en el marcador y en la línea del jugador; instantáneo con movimiento reducido.
- [x] **3.4** ~~Hit-stop 80 ms~~ **Descartado:** en un juego por turnos solo agrega espera sin aportar sensación.
- [x] **3.5** Prioridad visual: la sacudida solo en pérdidas relevantes; compras y cobros menores quedan discretos.
- [x] **3.6** Límites por calidad: «baja» → partículas ×0.4 y sin sacudida. Calidad Auto mide FPS (`fps-probe`, 3 s tras la intro) y baja sola a «baja» si la mediana pasa de 40 ms (evento `fx_fps_probe`).

**Extra de accesibilidad:** `LightningFlash` ya no parpadea con `prefers-reduced-motion`.
**Cambio de diseño:** en vez de un bus `fx.event`, un store zustand por efecto (`shakeStore`, `chipFxStore`, `moneyFlowStore`) y lectura `currentFx()` al momento del evento.
**Resultados:** 73 tests web (+23 nuevos) y 42 del motor en verde; typecheck/lint limpios; e2e 10/10; precache 6685.80 KiB (+3.3 KiB). Sonda de FPS verificada en el sandbox lento (`low`, mediana ~317 ms).
**Pendiente:** probar sacudida/FPS en un celular Android real (el sandbox usa GL por software).

---

### Bloque 4 — Escenografía viva  *(~14 h)*  ✅ HECHO

- [x] **4.1** Tablero vivo en reposo: la luz del sol cambia despacio (ciclo de 4 min, crema → dorado, ±10 % de intensidad, nunca oscurece) y 4 sombras de nubes cruzan el tablero. **Desviación:** son sombras, no nubes 3D, para no tapar casillas desde la vista aérea.
- [x] **4.2** Fichas con gesto propio: maíz y milpa se mecen, café respira y gira, la vaca mueve la cola, el pez aletea, el tractor vibra. Fórmulas simples, desfasadas por jugador, sin modelos nuevos.
- [x] **4.3** Construcciones: Punto de Atención = casita con puerta y ventana; Centro de Servicio BFA = edificio dorado con techo verde, puerta, ventanas y bandera que ondea. Geometrías compartidas y rebote al aparecer. **Cambio visible:** el hotel pasó de rojo a dorado/verde (paleta BFA, y el rojo no se distinguía del Riesgo).
- [x] **4.4** Clima por zona, simplificado: neblina sobre Metapán, Chalatenango y Berlín (zona alta) y brillo de sol sobre Sonsonate, Usulután y La Unión (costa). **Desviación:** el motor no tiene datos de región ni altitud, así que la lista de casillas está fija en `scene-life.ts`; pendiente validar con BFA.
- [x] **4.5** Cámara cinematográfica: zoom +20 % con desplazamiento hacia la casilla, 1.1 s, al comprar (`PurchaseStamp`) o al terminar de caminar a un Riesgo. Cualquier toque la omite. **Desviación:** usa zoom + desplazamiento de vista (no mueve la cámara) para no chocar con los controles orbitales.
- [x] **4.6** Sin mapas nuevos: se sigue usando `forest_slope_1k.hdr`; la única textura nueva es un degradado de 128 px generado en canvas.

**Ajustes nuevos (panel ✨):** «Escenario vivo» y «Cámara cinematográfica». Ambos se apagan solos en calidad baja y con movimiento reducido (queda la escena estática de antes). La calidad Auto ahora reacciona en vivo si la sonda de FPS baja la gama.
**Resultados:** 97 tests web (+24 nuevos) y 42 del motor en verde; typecheck/lint limpios; e2e 10/10; precache 6695.15 KiB (+9.4 KiB sobre el Bloque 3). En navegador: el zoom llega a 1.2×, no ocurre con el interruptor apagado, en calidad baja ni con movimiento reducido, y un toque lo cancela.
**Pendiente:** ver la escena en un celular Android real (sombras de nubes, neblina y consumo de batería); en el sandbox el render es por software.

---

### Bloque 5 — Audio ambiente y tensión  *(~8 h)*  ✅ HECHO

- [x] **5.1** Ambiente generativo (Tone.js, cero archivos) con 4 capas: viento, grillos, pájaros y oleaje. La capa depende de la casilla de la ficha activa: Ahuachapán/Atiquizaya → grillos, zonas de café (Chalchuapa, Santa Tecla, Opico, Jucuapa, Berlín) → pájaros, costa y golfo (Sonsonate, Usulután, La Unión) → oleaje, el resto → viento. Crossfade de 2 s. **Desviación:** la asignación está fija en `audio-mix.ts` (el motor no tiene regiones); pendiente validar con BFA, igual que la del Bloque 4. Las capas en silencio se detienen para ahorrar batería.
- [x] **5.2** Tensión: sube si **cualquier** jugador tiene saldo < ƒ300 o patrimonio ≥ 85 % de la meta (ƒ4,250); vuelve a `playing` con histéresis (saldo ≥ ƒ400 y patrimonio < ƒ4,000) para que no parpadee. Antes solo miraba al jugador humano con saldo < ƒ300. No toca las reglas de victoria: solo usa `WEALTH_VICTORY`.
- [x] **5.3** Mezcla: volumen general (también alcanza los efectos de sonido), música y ambiente por separado en ✨, con interruptor de ambiente. Atenuación automática (música −8 dB, ambiente −10 dB) mientras habla la voz (`speak()`), con liberación segura si el navegador no avisa el fin.
- [x] **5.4** Con la pestaña en segundo plano se suspende el contexto de audio (música y ambiente) y se reanuda al volver.

**Notas:** el ambiente y la música suenan con el botón 🎵 existente (hace falta ese gesto del jugador para iniciar el audio). Los efectos de sonido (`sfx`) usan su propio contexto y no se suspenden en segundo plano: son sonidos cortos.
**Resultados:** 121 tests web (+24 nuevos) y 42 del motor en verde; typecheck/lint limpios; e2e 10/10; precache 6712.10 KiB (+17 KiB sobre el Bloque 4). Peso agregado de audio ≈ 0 (síntesis). En navegador: capas por región con crossfade (oleaje 0.385 en La Unión, grillos 0.07 en Ahuachapán, pájaros 0.315 en Berlín), atenuación ×0.3, tensión con rival en ƒ250 y en ƒ4,400 y regreso a normal, audio suspendido con la pestaña oculta y capas detenidas al apagar.
**Pendiente:** escuchar el balance real en un celular Android (niveles de cada capa, sobre todo grillos y oleaje contra la música); el sandbox no tiene salida de audio.

---

### Bloque 6 — Dinámica multijugador  *(~14 h)*  ✅ HECHO

Toca el servidor (`apps/server/src/rooms/GameRoom.ts`) pero **no las reglas**.

- [x] **6.1** Temporizador de turno opcional al crear la sala: *sin límite* (por defecto), 60, 90 o 120 s (el servidor acota a 30–180 s). El plazo se reinicia con cada avance (cambio de jugador, etapa, puja o intercambio). Al vencer, el **piloto automático seguro** juega por quien se pasó. Cuenta regresiva ⏱ en pantalla, sincronizada con la hora del servidor, con aviso a ≤10 s.
- [x] **6.2** Reconexión a la misma partida (`allowReconnection`, 120 s): ante un corte o recarga el jugador queda **ausente** 📵 (no en bancarrota), el cliente reintenta solo cada 3 s (~105 s) y la pestaña recuerda la partida (`sessionStorage`), así que recargar vuelve a la mesa. **Desviación:** no hay "bot inteligente": ausente = piloto seguro, no un bot que decida compras. Si vence el plazo, pasa a bancarrota como antes. En la sala de espera quien sale se quita (sin reconexión).
- [x] **6.3** Reacciones: lista cerrada 👏 😅 🌧️ 🌽 (el servidor rechaza cualquier otro emoji) con enfriamiento de 1.5 s y barra de un toque fuera del chat. Opción de sala **"Solo reacciones"**: sin chat de texto (el servidor lo ignora). Por defecto el chat sigue libre, como antes.
- [x] **6.4** Código corto de 4 caracteres (sin O/I/0/1) visible en grande, botones **WhatsApp** y **Copiar enlace** (`/room/XXXX`); abrir el enlace lleva al lobby con el código ya puesto, y el campo acepta código, enlace pegado o el id largo anterior. **Revancha** en la pantalla de victoria: cuando todos los conectados la piden, la sala se reinicia en el mismo lugar (los ausentes se retiran; empieza el siguiente jugador; la partida se guarda con id `sala-2`, `sala-3`…).
- [x] **6.5** Pruebas: 47 en el servidor (23 de lógica pura + 24 que simulan la sala real: plazo vencido, ausente, subasta, impuesto, intercambio, desconexión, reconexión, abandono, revancha) y 12 nuevos en el cliente.

**Piloto automático seguro** (`room-logic.ts`): solo tira dados, rechaza comprar (la propiedad pasa a subasta entre los demás), pasa en subastas, rechaza intercambios, tira para salir de Emergencia y termina el turno. Cumple lo **obligatorio** que imponen las reglas (renta, impuesto y efecto de la carta), porque no se puede evitar. **Nunca** compra, construye, puja, hipoteca/deshipoteca, paga multa voluntaria, propone ni acepta intercambios; hay una prueba que lo verifica. Con todos desconectados no juega solo.
**Notas:** corrige de paso un fallo previo: salir después de terminada la partida volvía a calcular al ganador. Los códigos de sala viven en memoria del proceso (un solo servidor, como hoy); con varios servidores habría que moverlos a una base compartida.
**Resultados:** 133 tests web (+12) y 47 de servidor (nuevos; ahora `pnpm --filter @agropoly/server test`) en verde; typecheck/lint limpios; e2e 10/10; precache 6721.67 KiB (+9.6 KiB). Prueba real con servidor local y dos navegadores (móvil 393×727): crear con 60 s + solo reacciones, abrir enlace en minúsculas → lobby con código, unirse, iniciar, cuenta regresiva 60→58 s, reacción visible al otro jugador, recarga con regreso automático, piloto al vencer el plazo con aviso a ambos, corte de red con 📵 y recuperación; sin errores de página.
**Pendiente:** probar en celulares reales con datos móviles (cortes verdaderos); el botón de revancha está cubierto por pruebas del servidor pero no lo recorrí en pantalla (requiere terminar una partida en vivo).
**Pendiente BFA**: confirmar si se permiten reacciones y enlaces en salas con menores, y si "Solo reacciones" debería ser el valor por defecto para escuelas.

---

### Bloque 7 — Reto diario educativo y racha amable  *(~8 h)*  ✅ HECHO

- [x] **7.1** Reto diario de 3 preguntas (~3 min) en `/reto` («🌽 Reto del Día» en el inicio). Banco de 30 situaciones (`lib/daily-bank.ts`) apoyadas en conceptos del glosario; cada respuesta muestra por qué y la ficha del concepto (definición + analogía salvadoreña). Determinístico por fecha local del dispositivo (sin servidor, funciona sin conexión): el banco se recorre en ciclos barajados de 10 días sin repetir pregunta, y las opciones se barajan por fecha para que la correcta no esté siempre en la misma letra. Solo cuenta el primer intento del día.
- [x] **7.2** Racha amable: guarda racha actual **y mejor racha**. Faltar días solo reinicia el contador actual (la mejor y el total de retos nunca bajan). Si pasó más de un día se muestra «Hoy empezás una racha nueva. Tu mejor: N días.» Hay pruebas que impiden palabras de culpa o pérdida en todos los mensajes.
- [x] **7.3** Cinco logros nuevos de aprendizaje en `lib/achievements.ts`: Aprendiz del Día (1.er reto), Semilla de Constancia (racha de 3), Árbol de Constancia (racha de 7), Reto Perfecto (3/3) y Estudioso (10 retos, no hace falta que sean seguidos). Se calculan con la **mejor** racha, así que no se pierden.
- [x] **7.4** Pantalla con Maicita como guía (intro, retroalimentación en cada respuesta y cierre), barra de progreso, repaso de respuestas al final.
- [x] **7.5** Compartir: usa el generador del Bloque 2 (se añadió `detail` opcional a `ShareRow` para filas simples; el modo partida no cambia). La tarjeta lleva 🟩/🟨 por pregunta, «Aprendido / A repasar», lo aprendido y la racha.
- [ ] **7.6** Recordatorio push opt-in: **no se hizo** (era opcional, Fase 4.1; requiere servidor de notificaciones).

**Notas:** la fecha sale del reloj del dispositivo, así que cambiarlo permite repetir o adelantar retos; es aceptable porque no hay premios ni ranking. Analítica: `daily_challenge_started` y `daily_challenge_completed` (sin datos personales).
**Resultados:** 159 tests web (+26 nuevos: banco, selección por fecha, ciclos, racha, logros, tarjeta); typecheck/lint limpios; e2e 14/14 (4 nuevos del reto, en escritorio y móvil); precache 6745.52 KiB (+23.9 KiB sobre el Bloque 6). En navegador (móvil 393×727, build de producción): recarga **sin red** funciona, el resultado persiste al recargar, el día siguiente trae preguntas distintas con racha 2, saltar días muestra mensaje positivo y conserva la mejor racha, logro nuevo y tarjeta JPG generada; sin errores de página.
**Pendiente:** probar «modo avión» y compartir (WhatsApp/Instagram) en un celular real.
**Pendiente BFA**: revisar el banco de 30 preguntas (contenido financiero y tono para edades 9–19; no cita tasas ni productos nuevos) y los textos de Maicita.

---

### Bloque 8 — Voces pregrabadas offline  *(~8 h + trámite BFA)*  🟡 INFRAESTRUCTURA LISTA — audios sin generar

- [x] **8.1** Guion de 18 frases en `lib/voice-lines.json` (6 mascotas: turno, compra, INICIO, impuesto, riesgo, quiebra, construcción, subasta). Una prueba verifica que cada texto sea idéntico a una línea real de `mascot-dialogues.ts`. **La frase de victoria no entra:** lleva el nombre del jugador (dinámica) y seguirá con la voz del dispositivo.
- [ ] **8.2** Generar y comprimir los audios: **NO hecho.** Falta la llave (`OPENROUTER_API_KEY`) y que BFA apruebe el guion. Proveedor por defecto: **OpenRouter + Gemini TTS** (`google/gemini-3.8-flash-tts`, voz latina/salvadoreña pedida en el texto; una voz Gemini distinta por mascota, configurable con `TTS_VOICE_<MASCOTA>`); ElevenLabs queda como alternativa con `--provider=elevenlabs`. Script listo: `apps/web/scripts/generate-voices.mjs` (`--dry` muestra frases y caracteres sin gastar créditos; convierte con ffmpeg a WebM/Opus mono ~24 kbps; escribe `public/voices/manifest.json` con pesos reales; falla si pasa de 30 KB por archivo o 400 KB en total). Las llamadas a los proveedores no se pudieron probar en el sandbox: probar primero una frase (`--only=maicita-turno`) y escucharla (Gemini a veces lee la instrucción en voz alta; si pasa, ajustar `TTS_STYLE`).
- [x] **8.3** Reproductor con respaldo (`lib/voice-player.ts`): usa la grabación si existe en el manifiesto; si no hay archivo, no hay manifiesto, el formato no se reproduce o falla `play()`, cae a la voz del dispositivo (`speech.ts`). Baja la música/ambiente mientras habla y respeta el volumen general. `MascotOverlay` ya lo usa. **Sin audios el juego se comporta igual que antes.**
- [x] **8.4** Caché offline: al empezar partida se descargan todas las voces una vez por sesión (se omite sin conexión o con ahorro de datos). `vite.config.ts`: `/voices/*` CacheFirst con `rangeRequests` y el manifiesto StaleWhileRevalidate; **no** van al precache (no suben el instalador) y se excluyen del `navigateFallback`.

**Aceptación**: voces sin conexión ✔ (por caché tras la primera partida con red, cuando existan los archivos); si faltan, el juego sigue con la voz del dispositivo ✔; presupuesto de peso vigilado por prueba y por el script ✔ (18 × ~15 KB ≈ 270 KB estimados, tope 400 KB).
**Resultados:** 181 tests web (+22: guion, manifiesto, presupuesto, reproductor con audio falso, prefetch); typecheck/lint limpios; build OK, precache 6749.73 KiB (+4 KiB, solo código); e2e smoke + reto 14/14 con el manifiesto ausente (el servidor devuelve HTML y se trata como vacío).
**Pendiente:** correr el script con llave real, sumar los `.webm` + `manifest.json` y probar en celular real. Ojo con **iOS antiguo**: WebM/Opus puede no reproducirse y caería a la voz del dispositivo; si importa, generar también `.m4a` (AAC).
**Pendiente BFA**: aprobar el guion, y confirmar licencia/costos de las voces.

---

### Bloque 9 — Partida rápida de ~15 min *(requiere aprobación BFA)*  *(~10 h)*

**Este bloque SÍ toca una condición de victoria**, por eso va aparte y solo se hace si BFA lo aprueba.

- [x] **9.1** Documento de decisión (ADR) redactado: `docs/adr/ADR-001-partida-rapida.md`, estado **PROPUESTO**. Meta reducida tentativa (ƒ3,000) y alternativas; se calibra por simulación una vez aprobado.
- [ ] **9.2** Selector "Clásica / Rápida" en el lobby; la clásica queda por defecto y sin cambios.
- [ ] **9.3** Pruebas del motor para ambos modos y simulación de partidas rápidas.
- [ ] **9.4** Texto para escuelas y capacitaciones (guía breve del facilitador).

**Estado:** 9.2–9.4 **NO implementados a propósito**: cambian la condición de victoria y esperan aprobación de BFA. No se modificó `packages/game-engine`.

---

### 5.2 Orden recomendado

| Orden | Bloque | Por qué primero |
|---|---|---|
| 1 | Bloque 1 | Base de todo + vibración y sonidos variados |
| 2 | Bloque 2 | Mayor impacto de difusión |
| 3 | Bloque 3 | Se siente en cada turno |
| 4 | Bloque 5 | Barato (sin archivos) y sube el ambiente |
| 5 | Bloque 4 | El más grande; ya con la base y los ajustes listos |
| 6 | Bloque 6 | Mejora la experiencia de grupo |
| 7 | Bloque 7 | Da motivo para volver |
| 8 | Bloque 8 | Depende de trámite BFA |
| 9 | Bloque 9 | Solo con aprobación |

### 5.3 Dependencias y decisiones pendientes de BFA

- [ ] Texto institucional y enlace de la tarjeta compartible (Bloque 2).
- [ ] Reacciones y enlaces en salas con menores (Bloque 6).
- [ ] Banco de preguntas del reto diario (Bloque 7).
- [ ] Guion, licencia y costo de voces (Bloque 8).
- [ ] Aprobación de la partida rápida (Bloque 9).
- [ ] URL pública del juego (Pre-requisito 0.1): la tarjeta y los enlaces de sala la necesitan.

### 5.4 Entregable Fase 5

- [ ] Los bloques aprobados fusionados, cada uno con su nota de peso y rendimiento.
- [ ] Ajustes de efectos documentados para el usuario.
- [ ] Prueba en al menos 2 dispositivos Android reales (uno de gama baja).

---

## Riesgos identificados y mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| Apple rechaza por "mínima funcionalidad" (guideline 4.2) | Media | Alto | Destacar contenido educativo BFA único en review notes, mostrar que NO es solo wrapper web |
| Performance 3D pobre en gama baja Android | Media | Medio | Detección de device tier en Fase 1.5, fallback a calidad reducida |
| Web Speech sin voces español en algún device | Alta | Bajo | VoiceSettingsButton ya muestra guía install; en mobile fallback a TTS nativo via plugin `@capacitor-community/text-to-speech` |
| Build iOS bloquea proyecto por falta de Mac | Alta si BFA no tiene Mac | Alto | Contratar EAS Build (~$30/mes) o servicio Codemagic; alternativa: solo Android primera versión |
| Costos Apple Developer no aprobados por BFA | Media | Medio | Comenzar con PWA + Play Store; sumar iOS cuando haya budget |
| Política de privacidad incompleta bloquea publicación | Media | Alto | Coordinar **antes** con legal BFA — privacy policy URL pública requerida |
| Cambios de versión web rompen versión móvil | Baja-media | Medio | Pipeline CI/CD que corre tests E2E mobile antes de release |

---

## Cronograma indicativo

```
Semana 1     Pre-requisitos (validar versión web, decisiones BFA)
Semana 2-3   Fase 1: PWA polish + testing devices reales
Semana 4-5   Fase 2: Capacitor Android + Play Store submission
Semana 6     Espera review Google + fix de feedback
Semana 7-8   Fase 3: iOS Capacitor + Xcode + App Store submission
Semana 9-10  Espera review Apple + fix de feedback
Semana 11+   Fase 4: features mobile-only según prioridad
Paralelo     Fase 5: bloques de experiencia de juego (no depende de las tiendas; puede arrancar ya sobre la PWA)
```

**Total hasta tener app en ambas tiendas**: ~10 semanas (2.5 meses) con 1 dev parcial + coordinación BFA.

---

## Estimación de esfuerzo

| Fase | Dev hours | Coordinación BFA hours |
|------|-----------|------------------------|
| Fase 0 (pre-requisitos) | 4 | 16 |
| Fase 1 (PWA) | 24 | 4 |
| Fase 2 (Android) | 16 | 8 (Play Console + assets) |
| Fase 3 (iOS) | 24 | 12 (Apple Dev + assets + privacy) |
| Fase 4 (post) | continuo | continuo |
| Fase 5 (experiencia de juego, 9 bloques) | ~84 (≈75 sin el Bloque 9) | ~12 (aprobaciones de contenido) |
| **Total inicial** | **~68h dev** | **~40h BFA** |

---

## Costos recurrentes

| Item | Costo | Frecuencia |
|------|-------|------------|
| Apple Developer Program | $99 USD | Anual |
| Google Play Developer | $25 USD | Único |
| EAS Build / Codemagic (si no hay Mac) | $30 USD/mes | Mensual mientras se usa |
| Hosting server backend (Railway/Fly) | $5-20 USD/mes | Mensual |
| Hosting estático web (Vercel free tier) | $0 | — |
| Sentry error tracking (free tier) | $0 hasta 5k errors/mes | — |
| **Total año 1 mínimo** | **~$150 USD** | — |
| **Total año 1 con cloud build iOS** | **~$510 USD** | — |

---

## Criterios de éxito

**Fase 1 OK si**:
- PWA install rate ≥ 20% de visitantes web mobile
- Lighthouse PWA score ≥ 90
- Crash-free sessions ≥ 99% en al menos 6 devices testeados

**Fase 2 OK si**:
- App publicada en Play Store
- ≥ 100 instalaciones en primeros 30 días (vía marketing BFA)
- Rating Play Store ≥ 4.0 ⭐

**Fase 3 OK si**:
- App publicada en App Store
- Apple review aprueba en primera o segunda iteración
- Rating App Store ≥ 4.0 ⭐

**Fase 4 OK si**:
- Retención D7 ≥ 30%
- Sesión promedio ≥ 8 minutos
- Al menos 1 capítulo de Historias visto por usuario activo

---

## Documentos relacionados

- `INSTALL.md` — instalación versión web (esta es la base)
- `AGROPOLY_CONTEXT.md` — contexto maestro del proyecto
- `AGROPOLY_ADRs.md` — decisiones arquitectónicas

---

**Próxima acción cuando se autorice**: revisar y aprobar Pre-requisitos (Fase 0) con stakeholders BFA antes de arrancar Fase 1.
