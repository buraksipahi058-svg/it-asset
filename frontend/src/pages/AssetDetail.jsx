import { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
const BACKEND_URL = `http://${window.location.hostname}:3000`;
export default function AssetDetail() {
  const { id } = useParams(); 
  const [asset, setAsset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  // --- ZİMMETLEME (ASSIGN) STATE'LERİ ---
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [file, setFile] = useState(null);
  const [assignError, setAssignError] = useState('');

  // 1. Cihaz Detayını Çeken Fonksiyon (Tekrar çağırabilmek için dışarı çıkardık)
  const fetchAssetDetail = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${BACKEND_URL}/assets/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAsset(response.data);
    } catch (err) {
      console.error("Detay yüklenirken hata:", err);
      setError("Asset not found");
    } finally {
      setLoading(false); 
    }
  };

  // 2. Kullanıcıları Çeken Fonksiyon (Dropdown için)
  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${BACKEND_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data);
    } catch (err) {
      console.error("Kullanıcı listesi alınamadı", err);
    }
  };
  // return asset
  const handleReturn = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${BACKEND_URL}/assets/${id}/return`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // İşlem başarılıysa veriyi tazele
      fetchAssetDetail(); 
    } catch (err) {
      console.error("İade hatası:", err);
      alert("Return failed");
    }
  };

  // Sayfa açıldığında verileri getir
  useEffect(() => {
    fetchAssetDetail();
    fetchUsers();
  }, [id]);

  // 3. Form Gönderme (Submit) İşlemi
  const handleAssign = async (e) => {
    e.preventDefault();
    setAssignError('');

    if (!selectedUserId) {
      setAssignError("Lütfen bir kullanıcı seçin.");
      return;
    }

    try {
      const token = localStorage.getItem('token');
      
      // Dosya yükleyeceğimiz için klasik JSON yerine FormData kullanıyoruz
      const formData = new FormData();
      formData.append('userId', selectedUserId);
      if (file) {
        // Backend'deki upload.array('conditionPhoto') veya single ayarına uygun isim
        formData.append('conditionPhoto', file); 
      }

      await axios.post(`${BACKEND_URL}/assets/${id}/assign`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data' // Dosya gönderdiğimizi belirtiyoruz
        }
      });

      // Başarılı olursa formu kapat, içini temizle ve sayfadaki cihaz verisini yenile!
      setShowAssignForm(false);
      setFile(null);
      setSelectedUserId('');
      fetchAssetDetail(); 

    } catch (err) {
      console.error("Zimmetleme hatası:", err);
      setAssignError("Assignment failed");
    }
  };

  


  if (loading) return <p style={{ padding: '20px', fontSize: '18px' }}>Loading...</p>;
  if (error) return <p style={{ padding: '20px', color: 'red', fontSize: '18px' }}>{error}</p>;
  if (!asset) return <p style={{ padding: '20px' }}>Asset not found</p>;

 
  // --- SİLME (DELETE) İŞLEMİ ---
  const handleDelete = async () => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${BACKEND_URL}/assets/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // Başarılı olursa listeye geri dön
      navigate('/assets');
    } catch (err) {
      console.error("Silme hatası:", err);
      alert("Delete failed");
    }
  };
  // --- PDF İNDİRME İŞLEMİ ---
  // Artık parametre olarak tıkladığımız assignmentId'yi alıyor
  const handleDownloadPDF = async (assignmentId) => {
    try {
      const token = localStorage.getItem('token');

      // Doğrudan parametreden gelen ID ile istek atıyoruz
      const response = await axios.get(`${BACKEND_URL}/assignments/${assignmentId}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob' 
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `zimmet-formu-${assignmentId}.pdf`);
      document.body.appendChild(link);
      link.click();
      
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);

    } catch (err) {
      console.error("PDF indirilemedi:", err);
      alert("PDF export failed");
    }
  };
  return (
    
    <div style={{ padding: '20px', maxWidth: '800px', fontFamily: 'sans-serif' }}>
      <Navbar />
      {/* BAŞLIK VE ASSIGN BUTONU */}
      {/* BAŞLIK VE BUTONLAR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #eee', paddingBottom: '10px' }}>
        <h1 style={{ margin: 0 }}>{asset.name} Detayları</h1>
        
        {/* Butonları yan yana tutmak için kapsayıcı div */}
        <div>
          <button 
              onClick={() => navigate(`/assets/${id}/edit`)}
              style={{ padding: '10px 20px', backgroundColor: '#ffc107', color: 'black', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
            >
              Edit (Düzenle)
            </button>
            <button 
            onClick={handleDelete}
            style={{ padding: '10px 20px', backgroundColor: '#343a40', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            Delete (Sil)
          </button>
          
          {/* Sadece cihaz kullanımda değilse Assign butonunu göster */}
          {asset.status !== 'In Use' && (
            <button 
              onClick={() => setShowAssignForm(!showAssignForm)}
              style={{ padding: '10px 20px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              {showAssignForm ? 'İptal Et' : 'Assign (Zimmetle)'}
            </button>
          )}

          {/* Sadece cihaz kullanımda ise Return butonunu göster */}
          {asset.status === 'In Use' && (
            <button 
              onClick={handleReturn}
              style={{ padding: '10px 20px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
            >
              Return (İade Al)
            </button>
          )}
        </div>
      </div>

      {/* BASİT ZİMMETLEME FORMU (Koşullu Render) */}
      {showAssignForm && (
        <div style={{ border: '1px solid #ccc', padding: '20px', marginTop: '20px', backgroundColor: '#f0f8ff', borderRadius: '8px' }}>
          <h3>Cihazı Zimmetle</h3>
          <form onSubmit={handleAssign} style={{ display: 'flex', flexDirection: 'column', gap: '15px', maxWidth: '400px' }}>
            
            <div>
              <label style={{ display: 'block', marginBottom: '5px' }}>Kullanıcı Seç:</label>
              <select 
                value={selectedUserId} 
                onChange={(e) => setSelectedUserId(e.target.value)}
                style={{ width: '100%', padding: '8px' }}
              >
                <option value="">-- Bir Çalışan Seçin --</option>
                {users.map(user => (
                  <option key={user.id} value={user.id}>{user.name} ({user.email})</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '5px' }}>Durum Kanıt Fotoğrafı (Opsiyonel):</label>
              <input 
                type="file" 
                accept="image/*"
                onChange={(e) => setFile(e.target.files[0])}
                style={{ width: '100%' }}
              />
            </div>

            <button type="submit" style={{ padding: '10px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
              Kaydet ve Zimmetle
            </button>

            {assignError && <p style={{ color: 'red', margin: 0 }}>{assignError}</p>}
          </form>
        </div>
      )}
      
      {/* BİLGİ KARTI */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', backgroundColor: '#f9f9f9', padding: '20px', borderRadius: '8px', marginTop: '20px' }}>
        <div>
          <p><strong>Marka:</strong> {asset.brand}</p>
          <p><strong>Model:</strong> {asset.model}</p>
          <p><strong>Seri No:</strong> {asset.serialNumber}</p>
          <p><strong>Satın Alma:</strong> {asset.purchaseDate ? new Date(asset.purchaseDate).toLocaleDateString('tr-TR') : 'Belirtilmedi'}</p>
        </div>
        <div>
          <p><strong>Durum:</strong> <span style={{ padding: '4px 8px', backgroundColor: asset.status === 'In Use' ? '#e8f5e9' : '#e1f5fe', borderRadius: '4px' }}>{asset.status}</span></p>
          <p><strong>Kategori:</strong> {asset.category?.name || 'N/A'}</p>
          <p><strong>Lokasyon:</strong> {asset.location?.name || 'N/A'}</p>
          <p><strong>Zimmetli Kullanıcı:</strong> {asset.assignedUser?.name || 'Boşta (Unassigned)'}</p>
        </div>
      </div>
      {/* --- ZİMMET PDF İNDİR BUTONU --- */}
      {asset.status === 'In Use' && (
        <div style={{ marginTop: '20px', borderTop: '1px solid #ccc', paddingTop: '20px' }}>
          <button 
            onClick={() => {
              const activeAssignment = asset.assignments?.find(a => a.returnedAt === null);
              if (activeAssignment) {
                handleDownloadPDF(activeAssignment.id);
              } else {
                alert("Aktif zimmet kaydı bulunamadı.");
              }
            }}
            style={{
              backgroundColor: '#17a2b8', // Mavi tonlu güzel bir renk
              color: 'white',
              padding: '10px 20px',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            📄 Export Zimmet PDF
          </button>
        </div>
      )}
      {/* ANA FOTOĞRAFLAR */}
      <div style={{ marginTop: '30px' }}>
        <h3>Ana Fotoğraflar (Main Photo)</h3>
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
          {asset.mainPhoto && asset.mainPhoto.length > 0 ? (
            asset.mainPhoto.map((photo, index) => (
              <img 
                key={`main-${index}`} 
                src={`${BACKEND_URL}${photo}`} 
                alt={`Main ${index}`} 
                style={{ width: '200px', height: '200px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #ddd' }} 
              />
            ))
          ) : (
            <p style={{ color: 'gray' }}>Ana fotoğraf yüklenmemiş.</p>
          )}
        </div>
      </div>

      {/* ZİMMET / DURUM FOTOĞRAFLARI */}
      <div style={{ marginTop: '30px' }}>
        <h3>Zimmet / Durum Fotoğrafları (Condition Photo)</h3>
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
          {asset.conditionVerificationPhoto && asset.conditionVerificationPhoto.length > 0 ? (
            asset.conditionVerificationPhoto.map((photo, index) => (
              <img 
                key={`cond-${index}`} 
                src={`${BACKEND_URL}${photo}`} 
                alt={`Condition ${index}`} 
                style={{ width: '200px', height: '200px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #ddd' }} 
              />
            ))
          ) : (
            <p style={{ color: 'gray' }}>Kanıt/Durum fotoğrafı bulunmuyor.</p>
          )}
        </div>
      </div>
      {/* --- ZİMMET GEÇMİŞİ (ASSIGNMENT HISTORY) --- */}
      <div style={{ marginTop: '40px', borderTop: '2px solid #eee', paddingTop: '20px' }}>
        <h2>Zimmet Geçmişi (Assignment History)</h2>
        
        {asset.assignments && asset.assignments.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {asset.assignments.map(assignment => (
              <div key={assignment.id} style={{ 
                border: '1px solid #ccc', 
                padding: '15px', 
                borderRadius: '8px', 
                backgroundColor: assignment.returnedAt ? '#fafafa' : '#e8f5e9' // Aktif olanı yeşilimsi yap
              }}>
                <p style={{ margin: '0 0 5px 0' }}><strong>User:</strong> {assignment.user?.name || 'Bilinmeyen Kullanıcı'}</p>
                <p style={{ margin: '0 0 5px 0' }}><strong>Assigned At:</strong> {new Date(assignment.assignedAt).toLocaleString('tr-TR')}</p>
                <p style={{ margin: '0 0 10px 0' }}>
                  <strong>Returned At:</strong> {
                    assignment.returnedAt 
                      ? new Date(assignment.returnedAt).toLocaleString('tr-TR') 
                      : <span style={{ color: '#28a745', fontWeight: 'bold' }}>Still assigned (Hala kullanımda)</span>
                  }
                </p>

                {/* Varsa Durum Fotoğrafını Göster */}
                {assignment.conditionPhoto && (
                  <div style={{ marginBottom: '10px' }}>
                    <strong>Condition Photo:</strong><br />
                    <img 
                      src={`${BACKEND_URL}${assignment.conditionPhoto}`} 
                      alt="Condition" 
                      style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', marginTop: '5px', border: '1px solid #ddd' }} 
                    />
                  </div>
                )}

                {/* Tıklanan kaydın ID'sini fonksiyona gönderiyoruz */}
                <button 
                  onClick={() => handleDownloadPDF(assignment.id)}
                  style={{
                    backgroundColor: '#17a2b8',
                    color: 'white',
                    padding: '8px 16px',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: 'bold',
                    fontSize: '14px'
                  }}
                >
                  📄 Export PDF
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'gray' }}>Bu cihaza ait geçmiş zimmet kaydı bulunmuyor.</p>
        )}
      </div>
    </div>
  );
}
