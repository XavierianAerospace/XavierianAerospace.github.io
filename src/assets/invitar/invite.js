const token = location.hash.slice(1);
const instructions = document.querySelector('#instructions');
const openApp = document.querySelector('#open-app');
const openWeb = document.querySelector('#open-web');
const install = document.querySelector('#install');

if (/^[a-f0-9]{64}$/.test(token)) {
  const appLink = `xaeapp://auth/invite/${token}`;
  openApp.href = /Android/i.test(navigator.userAgent)
    ? `intent://auth/invite/${token}#Intent;scheme=xaeapp;package=app.xae.mobile;end`
    : appLink;
  openApp.hidden = false;
  openWeb.href = `https://xavierianaerospace.vercel.app/registro#${token}`;
  openWeb.hidden = false;
  install.hidden = false;
} else {
  instructions.textContent = 'La invitación está incompleta. Pide un enlace nuevo.';
}
