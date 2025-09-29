// options.js
async function load() {
  const res = await browser.runtime.sendMessage({ type: 'getBlockList' });
  const area = document.getElementById('blockListArea');
  const list = res && res.blockList ? res.blockList : [];
  area.value = list.join("\n");
}

document.getElementById('saveBtn').addEventListener('click', async () => {
  const area = document.getElementById('blockListArea');
  const lines = area.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  await browser.runtime.sendMessage({ type: 'setBlockList', blockList: lines });
  alert('Lista salva.');
});

document.getElementById('resetBtn').addEventListener('click', async () => {
  if (!confirm('Resetar para a lista padrão?')) return;
  await browser.runtime.sendMessage({ type: 'setBlockList', blockList: [] });
  await load();
  alert('Reset feito. Lista padrão será usada.');
});

load();
