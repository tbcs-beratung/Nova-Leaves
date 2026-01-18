import React, { useState, useEffect, useRef, useCallback } from 'react';

// ============================================================================
// GOOGLE SHEETS KONFIGURATION - HIER ANPASSEN!
// ============================================================================
const GOOGLE_SHEETS_CONFIG = {
  // Deine Google Apps Script Web App URL (nach Deployment)
  // WICHTIG: Ersetze diese URL mit deiner eigenen Script-URL!
  SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxELamRkuzUVw3vHYN7C09QwChJyqX8z2ay5v8GQYqL33z0tBu334yTQrMm5SzzY4-q/exec',
  
  // Deine Spreadsheet ID (bereits eingetragen!)
  SPREADSHEET_ID: '1g7mU4D5E1qk3eGG6PVCy_h6QPj810zrZ9G7y41YXj_0'
};

// ============================================================================
// KONSTANTEN
// ============================================================================
const PLATE_DIMENSIONS = { length: 200, width: 200, thickness: 10 };
const TARGET_DENSITY = 400;
const TEMPERATURE = 180;
const PRESSURE = 30;
const HOLD_TIME = 10;

const LEAF_TYPES = ['Eiche', 'Platane'];
const EXTRACTION_STATES = ['extrahiert', 'nicht extrahiert'];
const BINDER_PERCENTAGES = [20, 10, 5, 0];

const SUBSTRATE_VOLUME_M3 = (PLATE_DIMENSIONS.length / 1000) * (PLATE_DIMENSIONS.width / 1000) * (PLATE_DIMENSIONS.thickness / 1000);
const SUBSTRATE_VOLUME_CM3 = SUBSTRATE_VOLUME_M3 * 1e6;
const REQUIRED_MASS = TARGET_DENSITY * SUBSTRATE_VOLUME_M3 * 1000;
const SURFACE_AREA_M2 = (PLATE_DIMENSIONS.length / 1000) * (PLATE_DIMENSIONS.width / 1000);
const SURFACE_PRESSURE = PRESSURE * 1e5 * SURFACE_AREA_M2 / 1000;

// ============================================================================
// GOOGLE SHEETS API
// ============================================================================
const GoogleSheetsAPI = {
  isConfigured: () => {
    return GOOGLE_SHEETS_CONFIG.SCRIPT_URL !== 'HIER_DEINE_SCRIPT_URL_EINFUEGEN' &&
           GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID !== 'HIER_DEINE_SPREADSHEET_ID_EINFUEGEN';
  },

  async loadExperiments() {
    if (!this.isConfigured()) return null;
    try {
      const response = await fetch(
        `${GOOGLE_SHEETS_CONFIG.SCRIPT_URL}?action=read&spreadsheetId=${GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID}`
      );
      const data = await response.json();
      return data.experiments || [];
    } catch (error) {
      console.error('Fehler beim Laden:', error);
      return null;
    }
  },

  async saveExperiment(experiment) {
    if (!this.isConfigured()) return false;
    try {
      const response = await fetch(GOOGLE_SHEETS_CONFIG.SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          spreadsheetId: GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID,
          experiment: { ...experiment, photos: experiment.photos?.length || 0 }
        })
      });
      return true;
    } catch (error) {
      console.error('Fehler beim Speichern:', error);
      return false;
    }
  },

  async syncAll(experiments) {
    if (!this.isConfigured()) return false;
    try {
      await fetch(GOOGLE_SHEETS_CONFIG.SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'syncAll',
          spreadsheetId: GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID,
          experiments: experiments.map(e => ({ ...e, photos: e.photos?.length || 0 }))
        })
      });
      return true;
    } catch (error) {
      return false;
    }
  }
};

// ============================================================================
// EXPERIMENTS GENERATOR
// ============================================================================
const generateExperiments = () => {
  const experiments = [];
  let id = 1;
  for (const leaf of LEAF_TYPES) {
    for (const extraction of EXTRACTION_STATES) {
      for (const binder of BINDER_PERCENTAGES) {
        experiments.push({
          id: `V${String(id).padStart(2, '0')}`,
          leafType: leaf,
          extraction,
          binderPercentage: binder,
          status: 'geplant',
          bulkDensity: null,
          plannedDate: null,
          operator: null,
          notes: '',
          remarks: '',
          photos: [],
          results: { actualMass: null, actualThickness: null, actualDensity: null, observations: '' }
        });
        id++;
      }
    }
  }
  return experiments;
};

// ============================================================================
// STYLES
// ============================================================================
const styles = {
  app: { minHeight: '100vh', background: 'linear-gradient(135deg, #1a1f2e 0%, #2d3548 50%, #1a1f2e 100%)', fontFamily: "'Segoe UI', system-ui, sans-serif", color: '#e8e6e3', padding: 0, margin: 0 },
  header: { background: 'linear-gradient(90deg, #2a5934 0%, #1e4028 100%)', padding: '16px 40px', borderBottom: '3px solid #4a9960', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' },
  logo: { display: 'flex', alignItems: 'center', gap: '16px' },
  logoIcon: { width: '48px', height: '48px', background: '#4a9960', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' },
  title: { fontSize: '24px', fontWeight: '700', color: '#fff', margin: 0 },
  subtitle: { fontSize: '11px', color: '#8cb896', letterSpacing: '2px', textTransform: 'uppercase', marginTop: '4px' },
  nav: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  navButton: { padding: '10px 20px', background: 'transparent', border: '2px solid #4a9960', borderRadius: '6px', color: '#8cb896', fontSize: '12px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit' },
  navButtonActive: { background: '#4a9960', color: '#fff' },
  main: { maxWidth: '1400px', margin: '0 auto', padding: '32px 40px' },
  card: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '24px', marginBottom: '24px' },
  cardTitle: { fontSize: '16px', fontWeight: '600', color: '#4a9960', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', textTransform: 'uppercase', letterSpacing: '1px' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' },
  paramBox: { background: 'rgba(74, 153, 96, 0.1)', border: '1px solid rgba(74, 153, 96, 0.3)', borderRadius: '8px', padding: '16px', textAlign: 'center' },
  paramLabel: { fontSize: '11px', color: '#8cb896', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' },
  paramValue: { fontSize: '24px', fontWeight: '700', color: '#fff' },
  paramUnit: { fontSize: '12px', color: '#6b7280', marginLeft: '4px' },
  table: { width: '100%', borderCollapse: 'separate', borderSpacing: '0 4px' },
  th: { textAlign: 'left', padding: '12px 16px', fontSize: '11px', fontWeight: '600', color: '#8cb896', textTransform: 'uppercase', borderBottom: '2px solid rgba(74, 153, 96, 0.3)' },
  td: { padding: '14px 16px', fontSize: '13px', background: 'rgba(255,255,255,0.02)', borderTop: '1px solid rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.05)' },
  badge: { display: 'inline-block', padding: '4px 12px', borderRadius: '20px', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase' },
  badgePlanned: { background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24', border: '1px solid rgba(251, 191, 36, 0.3)' },
  badgeInProgress: { background: 'rgba(59, 130, 246, 0.2)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.3)' },
  badgeCompleted: { background: 'rgba(34, 197, 94, 0.2)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.3)' },
  button: { padding: '8px 16px', background: '#4a9960', border: 'none', borderRadius: '6px', color: '#fff', fontSize: '12px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit' },
  buttonSecondary: { background: 'transparent', border: '1px solid #4a9960', color: '#4a9960' },
  input: { width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#fff', fontSize: '14px', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' },
  select: { width: '100%', padding: '10px 14px', background: 'rgba(30,40,50,0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#fff', fontSize: '14px', fontFamily: 'inherit', cursor: 'pointer' },
  textarea: { width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#fff', fontSize: '14px', fontFamily: 'inherit', minHeight: '80px', resize: 'vertical', boxSizing: 'border-box' },
  modal: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modalContent: { background: '#1a1f2e', borderRadius: '16px', padding: '32px', maxWidth: '700px', width: '90%', maxHeight: '90vh', overflow: 'auto', border: '1px solid rgba(74, 153, 96, 0.3)' },
  formGroup: { marginBottom: '20px' },
  label: { display: 'block', fontSize: '12px', fontWeight: '600', color: '#8cb896', marginBottom: '8px', textTransform: 'uppercase' },
  statsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px', marginBottom: '24px' },
  statCard: { background: 'rgba(74, 153, 96, 0.1)', border: '1px solid rgba(74, 153, 96, 0.2)', borderRadius: '12px', padding: '20px', textAlign: 'center' },
  statNumber: { fontSize: '36px', fontWeight: '700', color: '#4a9960' },
  statLabel: { fontSize: '11px', color: '#8cb896', textTransform: 'uppercase', marginTop: '8px' },
  formulaBox: { background: 'rgba(0,0,0,0.3)', borderRadius: '8px', padding: '16px', fontFamily: 'monospace', fontSize: '13px', color: '#a5b4fc', marginTop: '12px' },
  syncStatus: { display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '20px', fontSize: '12px', fontWeight: '600' },
  syncOnline: { background: 'rgba(34, 197, 94, 0.2)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.3)' },
  syncOffline: { background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24', border: '1px solid rgba(251, 191, 36, 0.3)' },
  photoGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: '12px', marginTop: '12px' },
  photoThumb: { width: '100%', height: '80px', objectFit: 'cover', borderRadius: '8px', border: '2px solid rgba(255,255,255,0.1)' },
  photoUploadBox: { border: '2px dashed rgba(74, 153, 96, 0.5)', borderRadius: '8px', padding: '20px', textAlign: 'center', cursor: 'pointer', background: 'rgba(74, 153, 96, 0.05)' }
};

// ============================================================================
// COMPONENTS
// ============================================================================
const ParameterCard = ({ label, value, unit }) => (
  <div style={styles.paramBox}>
    <div style={styles.paramLabel}>{label}</div>
    <div style={styles.paramValue}>{value}<span style={styles.paramUnit}>{unit}</span></div>
  </div>
);

const StatusBadge = ({ status }) => {
  const badgeStyle = status === 'abgeschlossen' ? styles.badgeCompleted : status === 'in Bearbeitung' ? styles.badgeInProgress : styles.badgePlanned;
  return <span style={{...styles.badge, ...badgeStyle}}>{status}</span>;
};

const SyncIndicator = ({ status, lastSync, onSync }) => (
  <div style={{display: 'flex', alignItems: 'center', gap: '12px'}}>
    <div style={{...styles.syncStatus, ...(status === 'online' ? styles.syncOnline : styles.syncOffline)}}>
      {status === 'online' ? '🟢 Synchronisiert' : '🟡 Offline-Modus'}
    </div>
    {lastSync && <span style={{fontSize: '11px', color: '#6b7280'}}>Sync: {new Date(lastSync).toLocaleTimeString('de-DE')}</span>}
    <button style={{...styles.button, padding: '6px 12px'}} onClick={onSync}>🔄</button>
  </div>
);

const ExperimentModal = ({ experiment, onClose, onSave, syncStatus }) => {
  const [formData, setFormData] = useState({
    ...experiment,
    bulkDensity: experiment.bulkDensity || '',
    plannedDate: experiment.plannedDate || '',
    operator: experiment.operator || '',
    notes: experiment.notes || '',
    remarks: experiment.remarks || '',
    photos: experiment.photos || [],
    results: {
      actualMass: experiment.results?.actualMass || '',
      actualThickness: experiment.results?.actualThickness || '',
      observations: experiment.results?.observations || ''
    }
  });
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  const handleChange = (field, value) => setFormData(prev => ({...prev, [field]: value}));
  const handleResultChange = (field, value) => setFormData(prev => ({...prev, results: {...prev.results, [field]: value}}));

  const handlePhotoUpload = (e) => {
    Array.from(e.target.files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setFormData(prev => ({
          ...prev,
          photos: [...prev.photos, { id: Date.now() + Math.random(), data: event.target.result, name: file.name }]
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  const removePhoto = (photoId) => setFormData(prev => ({...prev, photos: prev.photos.filter(p => p.id !== photoId)}));

  const calculateActualDensity = () => {
    const mass = parseFloat(formData.results.actualMass);
    const thickness = parseFloat(formData.results.actualThickness);
    if (mass && thickness) {
      const volume = 0.2 * 0.2 * (thickness / 1000);
      return (mass / 1000) / volume;
    }
    return null;
  };

  const masses = (() => {
    const baseMass = REQUIRED_MASS;
    const binderMass = baseMass * (formData.binderPercentage / 100);
    return { substrate: (baseMass - binderMass).toFixed(1), binder: binderMass.toFixed(1), total: baseMass.toFixed(1) };
  })();

  const actualDensity = calculateActualDensity();

  const handleSave = async () => {
    setSaving(true);
    await onSave({ ...formData, results: { ...formData.results, actualDensity: calculateActualDensity() } });
    setSaving(false);
  };

  return (
    <div style={styles.modal} onClick={onClose}>
      <div style={styles.modalContent} onClick={e => e.stopPropagation()}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px'}}>
          <h2 style={{margin: 0, color: '#4a9960'}}>Versuch {experiment.id}</h2>
          <button style={{...styles.button, ...styles.buttonSecondary, padding: '8px 12px'}} onClick={onClose}>✕</button>
        </div>

        <div style={{...styles.card, background: 'rgba(74, 153, 96, 0.05)'}}>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            <div><span style={styles.label}>Laubart</span><div style={{fontSize: '18px', fontWeight: '600'}}>{experiment.leafType}</div></div>
            <div><span style={styles.label}>Extraktion</span><div style={{fontSize: '18px', fontWeight: '600'}}>{experiment.extraction}</div></div>
            <div><span style={styles.label}>Bindemittelanteil</span><div style={{fontSize: '18px', fontWeight: '600'}}>{experiment.binderPercentage}%</div></div>
            <div><span style={styles.label}>Status</span><div><StatusBadge status={formData.status} /></div></div>
          </div>
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📊 Berechnete Einwaage</h3>
          <div style={styles.formulaBox}>
            <div>Zielvolumen: {SUBSTRATE_VOLUME_CM3} cm³ | Zieldichte: {TARGET_DENSITY} kg/m³</div>
            <div style={{borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '8px', marginTop: '8px'}}>
              Laub-Substrat: <strong>{masses.substrate} g</strong> | Bindemittel: <strong>{masses.binder} g</strong>
              <div style={{color: '#4a9960', marginTop: '4px'}}>Gesamtmasse: <strong>{masses.total} g</strong></div>
            </div>
          </div>
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>🔬 Versuchsplanung</h3>
          <div style={styles.formGroup}>
            <label style={styles.label}>Status</label>
            <select style={styles.select} value={formData.status} onChange={e => handleChange('status', e.target.value)}>
              <option value="geplant">Geplant</option>
              <option value="in Bearbeitung">In Bearbeitung</option>
              <option value="abgeschlossen">Abgeschlossen</option>
            </select>
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Schüttdichte (kg/m³)</label>
            <input type="number" style={styles.input} value={formData.bulkDensity} onChange={e => handleChange('bulkDensity', e.target.value)} placeholder="z.B. 80" />
          </div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Geplantes Datum</label>
              <input type="date" style={styles.input} value={formData.plannedDate} onChange={e => handleChange('plannedDate', e.target.value)} />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Bearbeiter</label>
              <input type="text" style={styles.input} value={formData.operator} onChange={e => handleChange('operator', e.target.value)} placeholder="Name" />
            </div>
          </div>
          <div style={styles.formGroup}>
            <label style={styles.label}>Notizen</label>
            <textarea style={styles.textarea} value={formData.notes} onChange={e => handleChange('notes', e.target.value)} placeholder="Besonderheiten..." />
          </div>
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📸 Fotos (lokal)</h3>
          <input ref={fileInputRef} type="file" accept="image/*" multiple style={{display: 'none'}} onChange={handlePhotoUpload} />
          <div style={styles.photoUploadBox} onClick={() => fileInputRef.current?.click()}>
            <div style={{fontSize: '32px'}}>📷</div>
            <div style={{color: '#8cb896'}}>Klicken zum Hochladen</div>
          </div>
          {formData.photos.length > 0 && (
            <div style={styles.photoGrid}>
              {formData.photos.map(photo => (
                <div key={photo.id} style={{position: 'relative'}}>
                  <img src={photo.data} alt={photo.name} style={styles.photoThumb} />
                  <button style={{position: 'absolute', top: '-8px', right: '-8px', width: '24px', height: '24px', borderRadius: '50%', background: '#ef4444', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '12px'}} onClick={() => removePhoto(photo.id)}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📝 Beobachtungen</h3>
          <textarea style={{...styles.textarea, minHeight: '100px'}} value={formData.remarks} onChange={e => handleChange('remarks', e.target.value)} placeholder="Geruch, optische Veränderungen, Probleme..." />
        </div>

        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📈 Messergebnisse</h3>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Tatsächliche Masse (g)</label>
              <input type="number" step="0.1" style={styles.input} value={formData.results.actualMass} onChange={e => handleResultChange('actualMass', e.target.value)} />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>Tatsächliche Dicke (mm)</label>
              <input type="number" step="0.1" style={styles.input} value={formData.results.actualThickness} onChange={e => handleResultChange('actualThickness', e.target.value)} />
            </div>
          </div>
          {actualDensity && (
            <div style={{...styles.formulaBox, background: actualDensity >= 380 && actualDensity <= 420 ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)'}}>
              Ist-Dichte: <strong style={{color: actualDensity >= 380 && actualDensity <= 420 ? '#22c55e' : '#ef4444'}}>{actualDensity.toFixed(1)} kg/m³</strong>
              {' '}({((actualDensity - TARGET_DENSITY) / TARGET_DENSITY * 100).toFixed(1)}% Abweichung)
            </div>
          )}
          <div style={{...styles.formGroup, marginTop: '16px'}}>
            <label style={styles.label}>Qualitätsbeurteilung</label>
            <textarea style={styles.textarea} value={formData.results.observations} onChange={e => handleResultChange('observations', e.target.value)} placeholder="Visuelle Beurteilung..." />
          </div>
        </div>

        <div style={{display: 'flex', gap: '12px', justifyContent: 'flex-end'}}>
          <button style={{...styles.button, ...styles.buttonSecondary}} onClick={onClose}>Abbrechen</button>
          <button style={styles.button} onClick={handleSave} disabled={saving}>{saving ? '⏳ Speichern...' : '💾 Speichern'}</button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN APP
// ============================================================================
export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [experiments, setExperiments] = useState([]);
  const [selectedExperiment, setSelectedExperiment] = useState(null);
  const [filterLeaf, setFilterLeaf] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [syncStatus, setSyncStatus] = useState('offline');
  const [lastSync, setLastSync] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      if (GoogleSheetsAPI.isConfigured()) {
        const cloudData = await GoogleSheetsAPI.loadExperiments();
        if (cloudData && cloudData.length > 0) {
          const localData = JSON.parse(localStorage.getItem('novaleaves-experiments') || '[]');
          const mergedData = cloudData.map(cloudExp => {
            const localExp = localData.find(l => l.id === cloudExp.id);
            return { ...cloudExp, photos: localExp?.photos || [] };
          });
          setExperiments(mergedData);
          setSyncStatus('online');
          setLastSync(new Date().toISOString());
        } else {
          const defaultExps = generateExperiments();
          setExperiments(defaultExps);
          await GoogleSheetsAPI.syncAll(defaultExps);
          setSyncStatus('online');
        }
      } else {
        const saved = localStorage.getItem('novaleaves-experiments');
        setExperiments(saved ? JSON.parse(saved) : generateExperiments());
      }
      setLoading(false);
    };
    loadData();
  }, []);

  useEffect(() => {
    if (experiments.length > 0) localStorage.setItem('novaleaves-experiments', JSON.stringify(experiments));
  }, [experiments]);

  const handleSync = useCallback(async () => {
    if (!GoogleSheetsAPI.isConfigured()) return;
    const cloudData = await GoogleSheetsAPI.loadExperiments();
    if (cloudData !== null) {
      const mergedData = cloudData.length > 0 ? cloudData.map(cloudExp => {
        const localExp = experiments.find(l => l.id === cloudExp.id);
        return { ...cloudExp, photos: localExp?.photos || [] };
      }) : experiments;
      if (cloudData.length === 0) await GoogleSheetsAPI.syncAll(experiments);
      setExperiments(mergedData);
      setSyncStatus('online');
      setLastSync(new Date().toISOString());
    }
  }, [experiments]);

  const handleSaveExperiment = async (updatedExperiment) => {
    setExperiments(prev => prev.map(exp => exp.id === updatedExperiment.id ? updatedExperiment : exp));
    if (GoogleSheetsAPI.isConfigured()) {
      await GoogleSheetsAPI.saveExperiment(updatedExperiment);
      setLastSync(new Date().toISOString());
    }
    setSelectedExperiment(null);
  };

  const filteredExperiments = experiments.filter(exp => {
    if (filterLeaf !== 'all' && exp.leafType !== filterLeaf) return false;
    if (filterStatus !== 'all' && exp.status !== filterStatus) return false;
    return true;
  });

  const stats = {
    total: experiments.length,
    planned: experiments.filter(e => e.status === 'geplant').length,
    inProgress: experiments.filter(e => e.status === 'in Bearbeitung').length,
    completed: experiments.filter(e => e.status === 'abgeschlossen').length
  };

  const exportData = () => {
    const csv = [
      ['ID', 'Laubart', 'Extraktion', 'Bindemittel %', 'Status', 'Bearbeiter', 'Ist-Dichte', 'Bemerkungen'].join(';'),
      ...experiments.map(e => [e.id, e.leafType, e.extraction, e.binderPercentage, e.status, e.operator || '', e.results?.actualDensity?.toFixed(1) || '', `"${(e.remarks || '').replace(/"/g, '""')}"`].join(';'))
    ].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `novaleaves-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  if (loading) return (
    <div style={{...styles.app, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <div style={{textAlign: 'center'}}><div style={{fontSize: '48px'}}>🍂</div><div style={{color: '#8cb896'}}>Lade Versuchsdaten...</div></div>
    </div>
  );

  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <div style={styles.logo}>
          <div style={styles.logoIcon}>🍂</div>
          <div>
            <h1 style={styles.title}>NoVA Leaves Lab</h1>
            <div style={styles.subtitle}>Forschungsdokumentation Laubwerkstoffe</div>
          </div>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap'}}>
          <SyncIndicator status={syncStatus} lastSync={lastSync} onSync={handleSync} />
          <nav style={styles.nav}>
            {['overview', 'experiments', 'calculations', 'setup'].map(tab => (
              <button key={tab} style={{...styles.navButton, ...(activeTab === tab ? styles.navButtonActive : {})}} onClick={() => setActiveTab(tab)}>
                {tab === 'overview' ? 'Übersicht' : tab === 'experiments' ? 'Versuche' : tab === 'calculations' ? 'Berechnungen' : '⚙️ Setup'}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main style={styles.main}>
        {activeTab === 'overview' && (
          <>
            <div style={styles.statsGrid}>
              <div style={styles.statCard}><div style={styles.statNumber}>{stats.total}</div><div style={styles.statLabel}>Gesamt</div></div>
              <div style={{...styles.statCard, borderColor: 'rgba(251, 191, 36, 0.3)'}}><div style={{...styles.statNumber, color: '#fbbf24'}}>{stats.planned}</div><div style={styles.statLabel}>Geplant</div></div>
              <div style={{...styles.statCard, borderColor: 'rgba(59, 130, 246, 0.3)'}}><div style={{...styles.statNumber, color: '#3b82f6'}}>{stats.inProgress}</div><div style={styles.statLabel}>In Bearbeitung</div></div>
              <div style={{...styles.statCard, borderColor: 'rgba(34, 197, 94, 0.3)'}}><div style={{...styles.statNumber, color: '#22c55e'}}>{stats.completed}</div><div style={styles.statLabel}>Abgeschlossen</div></div>
            </div>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>⚙️ Versuchsparameter</h3>
              <div style={styles.grid}>
                <ParameterCard label="Plattenabmessung" value="200×200×10" unit="mm" />
                <ParameterCard label="Zieldichte" value={TARGET_DENSITY} unit="kg/m³" />
                <ParameterCard label="Temperatur" value={TEMPERATURE} unit="°C" />
                <ParameterCard label="Pressdruck" value={PRESSURE} unit="bar" />
                <ParameterCard label="Haltezeit" value={HOLD_TIME} unit="min" />
              </div>
            </div>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>🍂 Versuchsmatrix</h3>
              <div style={styles.formulaBox}>
                {LEAF_TYPES.length} Laubarten × {EXTRACTION_STATES.length} Extraktionszustände × {BINDER_PERCENTAGES.length} Bindemittelstufen = <strong>{experiments.length} Versuche</strong>
              </div>
            </div>
          </>
        )}

        {activeTab === 'experiments' && (
          <>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px'}}>
              <div style={{display: 'flex', gap: '12px'}}>
                <select style={{...styles.select, width: 'auto'}} value={filterLeaf} onChange={e => setFilterLeaf(e.target.value)}>
                  <option value="all">Alle Laubarten</option>
                  {LEAF_TYPES.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <select style={{...styles.select, width: 'auto'}} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                  <option value="all">Alle Status</option>
                  <option value="geplant">Geplant</option>
                  <option value="in Bearbeitung">In Bearbeitung</option>
                  <option value="abgeschlossen">Abgeschlossen</option>
                </select>
              </div>
              <button style={styles.button} onClick={exportData}>📥 CSV Export</button>
            </div>
            <div style={styles.card}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>ID</th>
                    <th style={styles.th}>Laubart</th>
                    <th style={styles.th}>Extraktion</th>
                    <th style={styles.th}>Bindemittel</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Bearbeiter</th>
                    <th style={styles.th}>Ist-Dichte</th>
                    <th style={styles.th}>Aktion</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExperiments.map(exp => (
                    <tr key={exp.id}>
                      <td style={{...styles.td, fontWeight: '600', color: '#4a9960'}}>{exp.id}</td>
                      <td style={styles.td}>{exp.leafType}</td>
                      <td style={styles.td}>{exp.extraction}</td>
                      <td style={styles.td}>{exp.binderPercentage}%</td>
                      <td style={styles.td}><StatusBadge status={exp.status} /></td>
                      <td style={styles.td}>{exp.operator || '—'}</td>
                      <td style={styles.td}>{exp.results?.actualDensity ? `${exp.results.actualDensity.toFixed(1)} kg/m³` : '—'}</td>
                      <td style={styles.td}><button style={{...styles.button, padding: '6px 12px'}} onClick={() => setSelectedExperiment(exp)}>Bearbeiten</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeTab === 'calculations' && (
          <>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>🔢 Grundberechnungen</h3>
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px'}}>
                <div>
                  <h4 style={{color: '#8cb896'}}>Volumen</h4>
                  <div style={styles.formulaBox}>V = {PLATE_DIMENSIONS.length}×{PLATE_DIMENSIONS.width}×{PLATE_DIMENSIONS.thickness} mm³ = <strong>{SUBSTRATE_VOLUME_CM3} cm³</strong></div>
                </div>
                <div>
                  <h4 style={{color: '#8cb896'}}>Masse</h4>
                  <div style={styles.formulaBox}>m = {TARGET_DENSITY} kg/m³ × V = <strong>{REQUIRED_MASS.toFixed(1)} g</strong></div>
                </div>
              </div>
            </div>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>📊 Einwaage nach Bindemittelanteil</h3>
              <table style={styles.table}>
                <thead><tr><th style={styles.th}>Bindemittel</th><th style={styles.th}>Substrat</th><th style={styles.th}>Binder</th><th style={styles.th}>Gesamt</th></tr></thead>
                <tbody>
                  {BINDER_PERCENTAGES.map(bp => {
                    const bm = REQUIRED_MASS * (bp / 100);
                    return <tr key={bp}><td style={styles.td}>{bp}%</td><td style={styles.td}>{(REQUIRED_MASS - bm).toFixed(1)} g</td><td style={styles.td}>{bm.toFixed(1)} g</td><td style={{...styles.td, color: '#4a9960', fontWeight: '600'}}>{REQUIRED_MASS.toFixed(1)} g</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>📚 Normen & Quellen</h3>
              <div style={{display: 'grid', gap: '12px'}}>
                <div style={styles.formulaBox}><strong>EN 622-5:2009</strong> - Faserplatten – Anforderungen für MDF<br/><a href="https://www.beuth.de/de/norm/din-en-622-5/113931855" target="_blank" rel="noopener noreferrer" style={{color: '#4a9960'}}>→ Beuth Verlag</a></div>
                <div style={styles.formulaBox}><strong>EN 310</strong> - Biegefestigkeit | <strong>EN 317</strong> - Dickenquellung | <strong>EN 319</strong> - Querzugfestigkeit | <strong>EN 323</strong> - Rohdichte</div>
                <div style={{...styles.formulaBox, background: 'rgba(251, 191, 36, 0.1)'}}>
                  <strong>Hinweis:</strong> Zieldichte {TARGET_DENSITY} kg/m³ liegt unter MDF-Standard (650-800 kg/m³). Entspricht eher ULDF/LDF.
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'setup' && (
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>🚀 Setup-Anleitung für Team-Kollaboration</h3>
            
            <div style={{...styles.formulaBox, background: 'rgba(74, 153, 96, 0.1)', marginBottom: '24px'}}>
              <h4 style={{color: '#4a9960', marginBottom: '12px'}}>Status: {GoogleSheetsAPI.isConfigured() ? '✅ Konfiguriert' : '⚠️ Nicht konfiguriert - Script-URL fehlt noch!'}</h4>
              <p>Spreadsheet-ID: <code>{GOOGLE_SHEETS_CONFIG.SPREADSHEET_ID}</code></p>
              <p>Script-URL: <code>{GOOGLE_SHEETS_CONFIG.SCRIPT_URL}</code></p>
            </div>

            <div style={{marginBottom: '24px'}}>
              <h4 style={{color: '#8cb896', marginBottom: '12px'}}>Nächster Schritt: Script-URL eintragen</h4>
              <p>Öffne die Datei <code>src/App.jsx</code> und ersetze in Zeile 8:</p>
              <pre style={{background: 'rgba(0,0,0,0.4)', padding: '16px', borderRadius: '8px', overflow: 'auto', fontSize: '12px', marginTop: '12px'}}>
{`SCRIPT_URL: 'https://script.google.com/macros/s/DEINE_ID/exec'`}
              </pre>
            </div>
          </div>
        )}
      </main>

      {selectedExperiment && (
        <ExperimentModal 
          experiment={selectedExperiment}
          onClose={() => setSelectedExperiment(null)}
          onSave={handleSaveExperiment}
          syncStatus={syncStatus}
        />
      )}
    </div>
  );
}
