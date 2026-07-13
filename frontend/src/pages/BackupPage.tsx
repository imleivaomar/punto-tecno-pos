import { useRef, useState } from 'react';
import { api } from '../api/client';

export default function BackupPage() {
  const [downloading, setDownloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleDownload() {
    setError('');
    setDownloading(true);
    try {
      const res = await api.get('/backup/export', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al generar el backup');
    } finally {
      setDownloading(false);
    }
  }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setPendingFile(file);
    setConfirmText('');
    setError('');
    setSuccessMsg('');
  }

  async function handleRestore() {
    if (!pendingFile) return;
    setError('');
    setSuccessMsg('');
    setRestoring(true);
    try {
      const text = await pendingFile.text();
      const json = JSON.parse(text);
      await api.post('/backup/import', json);
      setSuccessMsg('Backup restaurado correctamente.');
      setPendingFile(null);
      setConfirmText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al restaurar el backup');
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Backup</h1>

      {successMsg && (
        <div className="rounded-lg bg-green-100 p-2 text-sm text-green-800 dark:bg-green-900 dark:text-green-200">
          {successMsg}
        </div>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="card space-y-2">
        <h2 className="text-lg font-bold">Descargar backup</h2>
        <p className="text-sm text-gray-500">
          Descarga un archivo JSON con todos los datos del sistema (sucursales, productos, usuarios, ventas, clientes, etc.).
        </p>
        <button className="btn-primary btn-lg" onClick={handleDownload} disabled={downloading}>
          {downloading ? 'Generando...' : '⬇ Descargar backup'}
        </button>
      </div>

      <div className="card space-y-2 border-2 border-red-500">
        <h2 className="text-lg font-bold text-red-500">Restaurar backup</h2>
        <p className="text-sm text-gray-500">
          ⚠ Esta acción <strong>reemplaza TODOS los datos</strong> del sistema por los del archivo seleccionado. No se puede deshacer.
        </p>
        <input ref={fileInputRef} type="file" accept=".json" className="input" onChange={handleFileSelected} />

        {pendingFile && (
          <div className="space-y-2 rounded-lg bg-red-50 p-3 dark:bg-red-900/30">
            <p className="text-sm">
              Archivo seleccionado: <strong>{pendingFile.name}</strong>
            </p>
            <p className="text-sm">
              Para confirmar, escribí <strong>CONFIRMAR</strong> en el siguiente campo:
            </p>
            <input
              className="input"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="CONFIRMAR"
            />
            <button
              className="btn-danger btn-lg"
              disabled={confirmText !== 'CONFIRMAR' || restoring}
              onClick={handleRestore}
            >
              {restoring ? 'Restaurando...' : '🗄 Restaurar backup'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
