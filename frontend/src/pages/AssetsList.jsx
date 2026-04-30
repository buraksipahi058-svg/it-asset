import { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
const BACKEND_URL = `http://${window.location.hostname}:3000`;
export default function Assets() {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  // 1. FİLTRE STATE'İ (Kullanıcının yazdığı değerleri tutar)
  const [filters, setFilters] = useState({
    name: '',
    serialNumber: '',
    user: '',
    categoryId: '',
    locationId: '',
    status: ''
  });

  // 2. VERİ ÇEKME FONKSİYONU (Query parametreleri ile)
  const fetchAssets = async (currentFilters = filters) => {
    setLoading(true);
    setError(null);
    
    try {
      const token = localStorage.getItem('token');

      // Sadece içi dolu olan filtreleri objeye ekleyelim ki boş yere "?name=" gitmesin
      const queryParams = {};
      if (currentFilters.name) queryParams.name = currentFilters.name;
      if (currentFilters.serialNumber) queryParams.serialNumber = currentFilters.serialNumber;
      if (currentFilters.user) queryParams.user = currentFilters.user;
      if (currentFilters.categoryId) queryParams.categoryId = currentFilters.categoryId;
      if (currentFilters.locationId) queryParams.locationId = currentFilters.locationId;
      if (currentFilters.status && currentFilters.status !== 'All') queryParams.status = currentFilters.status;

      // Axios, "params" objesini otomatik olarak "/assets?name=X&status=Y" formatına çevirir
      const response = await axios.get(`${BACKEND_URL}/assets`, {
        headers: { Authorization: `Bearer ${token}` },
        params: queryParams
      });

      setAssets(response.data);
    } catch (err) {
      console.error("Varlıklar yüklenemedi:", err);
      setError("Failed to load assets");
    } finally {
      setLoading(false);
    }
  };

  // Sayfa ilk yüklendiğinde filtresiz (tüm verileri) çek
  useEffect(() => {
    fetchAssets({});
  }, []);

  // İnput alanları değiştikçe filtre state'ini güncelleyen fonksiyon
  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  // 3. SEARCH BUTONU
  const handleSearch = () => {
    fetchAssets(filters); // Mevcut filtre state'i ile istek at
  };

  // 4. CLEAR BUTONU
  const handleClear = () => {
    const emptyFilters = {
      name: '',
      serialNumber: '',
      user: '',
      categoryId: '',
      locationId: '',
      status: ''
    };
    setFilters(emptyFilters); // Kutuları boşalt
    fetchAssets(emptyFilters); // Listeyi tamamen sıfırlayarak baştan çek
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1000px', fontFamily: 'sans-serif' }}>
      <Navbar />
      {/* BAŞLIK VE YENİ EKLE BUTONU */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>Cihaz Listesi</h2>
        <button 
          onClick={() => navigate('/assets/new')}
          style={{ padding: '10px 20px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          + Create Asset
        </button>
      </div>

      {/* ARAMA VE FİLTRELEME UI (KUTUSU) */}
      <div style={{ backgroundColor: '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #ddd' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
          <input type="text" name="name" placeholder="Search by name" value={filters.name} onChange={handleFilterChange} style={{ padding: '8px', flex: '1', minWidth: '180px' }} />
          <input type="text" name="serialNumber" placeholder="Search by serial number" value={filters.serialNumber} onChange={handleFilterChange} style={{ padding: '8px', flex: '1', minWidth: '180px' }} />
          <input type="text" name="user" placeholder="Search by user" value={filters.user} onChange={handleFilterChange} style={{ padding: '8px', flex: '1', minWidth: '180px' }} />
        </div>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <input type="number" name="categoryId" placeholder="Category ID" value={filters.categoryId} onChange={handleFilterChange} style={{ padding: '8px', flex: '1', minWidth: '180px' }} />
          <input type="number" name="locationId" placeholder="Location ID" value={filters.locationId} onChange={handleFilterChange} style={{ padding: '8px', flex: '1', minWidth: '180px' }} />
          
          <select name="status" value={filters.status} onChange={handleFilterChange} style={{ padding: '8px', flex: '1', minWidth: '180px' }}>
            <option value="">All</option>
            <option value="In Use">In Use</option>
            <option value="In Storage">In Storage</option>
            <option value="Faulty">Faulty</option>
            <option value="Lost">Lost</option>
            <option value="Under Maintenance">Under Maintenance</option>
            <option value="Disposed">Disposed</option>
          </select>
        </div>

        {/* SEARCH VE CLEAR BUTONLARI */}
        <div style={{ marginTop: '15px', display: 'flex', gap: '10px' }}>
          <button onClick={handleSearch} style={{ padding: '10px 20px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
            Search
          </button>
          <button onClick={handleClear} style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
            Clear
          </button>
        </div>
      </div>

      {/* LİSTE YÜKLENİYOR / HATA DURUMU */}
      {loading && <p>Loading...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {/* CİHAZLARI LİSTELEME */}
      {!loading && !error && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {assets.length === 0 ? (
            <p style={{ color: 'gray' }}>Hiç cihaz bulunamadı veya arama kriterlerine uyan kayıt yok.</p>
          ) : (
            assets.map(asset => (
              <div key={asset.id} style={{ border: '1px solid #ccc', padding: '15px', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff' }}>
                <div>
                  <h3 style={{ margin: '0 0 5px 0' }}>{asset.name} <span style={{fontSize: '14px', color: '#555'}}>({asset.brand})</span></h3>
                  <p style={{ margin: '0', color: '#555', fontSize: '14px' }}>
                    Seri No: {asset.serialNumber} | Durum: <strong>{asset.status}</strong> | Zimmetli: {asset.assignedUser?.name || 'Boşta'}
                  </p>
                </div>
                <button 
                  onClick={() => navigate(`/assets/${asset.id}`)}
                  style={{ padding: '8px 15px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Detay
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}