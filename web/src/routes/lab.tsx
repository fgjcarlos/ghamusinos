/**
 * Lab page — list GPX tracks, upload new ones, delete, compare.
 *
 * Foundation-only (#124 frontend). Issue #125 (TrackDetailPage con
 * mapa y elevación) y #126 (ComparisonMode + RiskZones) llegan en
 * PRs separados: este PR sienta el layout + datos + acciones.
 */

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteGpxTrack, listGpxTracks, uploadGpx } from '../lib/api/gpx';
import { ApiError, GpxTrackSummary } from '../lib/api/types';
import { FileUploadZone } from '../features/lab/FileUploadZone';
import styles from './Lab.module.css';

const PAGE_SIZE = 20;

export default function Lab() {
  const [tracks, setTracks] = useState<GpxTrackSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const refresh = useCallback(async (newOffset: number) => {
    setLoading(true);
    setError(null);
    try {
      const page = await listGpxTracks(PAGE_SIZE, newOffset);
      setTracks(page.data);
      setHasNext(page.has_next);
      setOffset(newOffset);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(0);
    // noImplicitReturns: cleanup explícito
    return undefined;
  }, [refresh]);

  const onUpload = useCallback(
    async (file: File) => {
      setUploading(true);
      setError(null);
      try {
        await uploadGpx(file);
        await refresh(0);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : String(e));
      } finally {
        setUploading(false);
      }
    },
    [refresh],
  );

  const onDelete = useCallback(
    async (id: string) => {
      if (!window.confirm('¿Borrar esta ruta? No se puede deshacer.')) return;
      try {
        await deleteGpxTrack(id);
        await refresh(offset);
      } catch (e) {
        setError(e instanceof ApiError ? e.message : String(e));
      }
    },
    [offset, refresh],
  );

  const toggleSelected = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 3) next.add(id); // tope de compare = 3
      return next;
    });
  };

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Laboratorio GPX</h1>

      <section className={styles.upload}>
        <FileUploadZone onUpload={onUpload} disabled={uploading} />
      </section>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      <section>
        {selected.size >= 2 && (
          <Link
            to={`/lab/compare?ids=${Array.from(selected).join(',')}`}
            className={styles.compare}
          >
            Comparar {selected.size} rutas
          </Link>
        )}

        {loading ? (
          <p className={styles.status}>Cargando rutas…</p>
        ) : tracks.length === 0 ? (
          <p className={styles.status}>Aún no hay rutas. Sube tu primer archivo .gpx.</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.selectCell}>
                  <span className={styles.srOnly}>Comparar</span>
                </th>
                <th>Nombre</th>
                <th>Distancia</th>
                <th>D+</th>
                <th>Dificultad</th>
                <th>
                  <span className={styles.srOnly}>Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((t) => {
                const id = t.track.id.bytes;
                const km = `${(t.analysis.distance_m / 1000).toFixed(1)} km`;
                const dPlus = `${Math.round(t.analysis.d_plus_m)} m`;
                return (
                  <tr key={id}>
                    <td className={styles.selectCell}>
                      <label className={styles.check}>
                        <input
                          type="checkbox"
                          checked={selected.has(id)}
                          onChange={() => toggleSelected(id)}
                          aria-label={`Seleccionar ${t.track.name} para comparar`}
                        />
                      </label>
                    </td>
                    <td className={styles.nameCell}>
                      <Link to={`/lab/${id}`} className={styles.name}>
                        {t.track.name}
                      </Link>
                    </td>
                    <td className={`${styles.fact} ${styles.num}`}>{km}</td>
                    <td className={`${styles.fact} ${styles.num}`}>{dPlus}</td>
                    <td className={styles.fact}>{t.analysis.difficulty_label}</td>
                    <td className={styles.factsMobile} aria-hidden="true">
                      {km} · D+ {dPlus} · {t.analysis.difficulty_label}
                    </td>
                    <td className={styles.actionCell}>
                      <button
                        type="button"
                        className={styles.delete}
                        onClick={() => onDelete(id)}
                        aria-label={`Borrar ${t.track.name}`}
                      >
                        Borrar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <nav className={styles.pager} aria-label="Paginación">
          <button type="button" disabled={offset === 0} onClick={() => refresh(offset - PAGE_SIZE)}>
            ← Anterior
          </button>
          <button type="button" disabled={!hasNext} onClick={() => refresh(offset + PAGE_SIZE)}>
            Siguiente →
          </button>
        </nav>
      </section>
    </div>
  );
}
