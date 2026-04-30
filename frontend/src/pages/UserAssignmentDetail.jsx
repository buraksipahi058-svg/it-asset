import { useState, useEffect } from 'react';
import axios from 'axios';
import { useParams } from 'react-router-dom';

const BACKEND_URL = `http://${window.location.hostname}:3000`;

export default function UserAssignmentDetail() {
  const { id } = useParams();
  const [assignment, setAssignment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form Görünürlük ve Hata State'leri
  const [showItemForm, setShowItemForm] = useState(false);
  const [formError, setFormError] = useState('');

  // Form Veri State'leri
  const [itemType, setItemType] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [imei, setImei] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [description, setDescription] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [warrantyStatus, setWarrantyStatus] = useState('');

  const fetchDetail = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${BACKEND_URL}/user-assignments/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAssignment(response.data);
    } catch (err) {
      setError('Failed to load user assignment');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [id]);

  // ADIM 12: İade Al Butonu Fonksiyonu
  const handleReturnItem = async (itemId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.post(`${BACKEND_URL}/user-assignments/items/${itemId}/return`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchDetail(); // Başarılıysa veriyi yenile
    } catch (err) {
      alert('Kalem iade alınamadı');
    }
  };

  // ADIM 12: Sil Butonu Fonksiyonu (Confirm modal kaldırıldı)
  const handleDeleteItem = async (itemId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${BACKEND_URL}/user-assignments/items/${itemId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchDetail(); // Başarılıysa veriyi yenile
    } catch (err) {
      alert('Kalem silinemedi');
    }
  };

  const handleItemTypeChange = (e) => {
    setItemType(e.target.value);
    setBrandModel('');
    setSerialNumber('');
    setImei('');
    setPhoneNumber('');
    setPurchaseDate('');
    setWarrantyStatus('');
  };

  const handleCancelForm = () => {
    setShowItemForm(false);
    setFormError('');
    setItemType('');
    setBrandModel('');
    setSerialNumber('');
    setImei('');
    setPhoneNumber('');
    setDescription('');
    setPurchaseDate('');
    setWarrantyStatus('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    try {
      const token = localStorage.getItem('token');
      await axios.post(`${BACKEND_URL}/user-assignments/${id}/items`, {
        itemType,
        brandModel,
        serialNumber,
        imei,
        phoneNumber,
        description,
        purchaseDate,
        warrantyStatus
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      handleCancelForm();
      fetchDetail();
    } catch (err) {
      setFormError('Kalem eklenemedi');
    }
  };

  const showBrandModel = ['NOTEBOOK', 'PHONE', 'MONITOR'].includes(itemType);
  const showSerialNumber = ['NOTEBOOK', 'MONITOR', 'ACCESSORY', 'KEYBOARD_MOUSE'].includes(itemType);
  const showImei = itemType === 'PHONE';
  const showPhoneNumber = itemType === 'SIM_CARD';
  const showPurchaseDate = ['NOTEBOOK', 'PHONE', 'MONITOR'].includes(itemType);
  const showWarrantyStatus = ['NOTEBOOK', 'PHONE', 'MONITOR'].includes(itemType);
  const showDescription = itemType !== '';

  if (loading) return <p style={{ padding: '20px' }}>Loading...</p>;
  if (error) return <p style={{ padding: '20px', color: 'red' }}>{error}</p>;
  if (!assignment) return null;

  return (
    <div style={{ padding: '20px', maxWidth: '900px', margin: '0 auto' }}>
      
      {/* ÜST KISIM: Zimmet Belge Bilgileri */}
      <div style={{ backgroundColor: '#f8f9fa', padding: '20px', borderRadius: '8px', border: '1px solid #ddd', marginBottom: '30px' }}>
        <h2 style={{ marginTop: 0 }}>Zimmet Belge Detayı</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <p><strong>Belge No:</strong> {assignment.documentNo}</p>
          <p><strong>Personel Adı:</strong> {assignment.user?.name || '-'}</p>
          <p><strong>Departman:</strong> {assignment.department || '-'}</p>
          <p><strong>Teslim Tarihi:</strong> {new Date(assignment.deliveryDate).toLocaleDateString('tr-TR')}</p>
          <p>
            <strong>İade Tarihi:</strong>{' '}
            {assignment.returnDate 
              ? new Date(assignment.returnDate).toLocaleDateString('tr-TR') 
              : <span style={{ color: 'orange', fontWeight: 'bold' }}>Henüz tamamen iade edilmedi</span>}
          </p>
          <p><strong>Notlar:</strong> {assignment.notes || '-'}</p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
        <h3 style={{ margin: 0 }}>Zimmet Kalemleri</h3>
        
        {!showItemForm && (
          <button 
            onClick={() => setShowItemForm(true)}
            style={{ padding: '10px 15px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
          >
            + Kalem Ekle
          </button>
        )}
      </div>

      {showItemForm && (
        <div style={{ backgroundColor: '#e9ecef', padding: '20px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #b8daff' }}>
          <h4 style={{ marginTop: 0, color: '#0056b3' }}>Yeni Kalem Ekle</h4>
          {formError && <p style={{ color: 'red' }}>{formError}</p>}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            
            <div>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Kalem Tipi (Zorunlu)</label>
              <select 
                value={itemType}
                onChange={handleItemTypeChange}
                required
                style={{ width: '100%', padding: '8px', maxWidth: '300px' }}
              >
                <option value="">-- Tip Seçiniz --</option>
                <option value="NOTEBOOK">Notebook</option>
                <option value="PHONE">Telefon</option>
                <option value="SIM_CARD">Sim Kart</option>
                <option value="MONITOR">Monitör</option>
                <option value="ACCESSORY">Aksesuar</option>
                <option value="BAG">Çanta</option>
                <option value="KEYBOARD_MOUSE">Klavye & Mouse</option>
                <option value="OTHER">Diğer</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              {showBrandModel && (
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>Marka Model</label>
                  <input type="text" value={brandModel} onChange={(e) => setBrandModel(e.target.value)} style={{ width: '100%', padding: '8px' }} />
                </div>
              )}
              {showSerialNumber && (
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>Seri No</label>
                  <input type="text" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} style={{ width: '100%', padding: '8px' }} />
                </div>
              )}
              {showImei && (
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>IMEI</label>
                  <input type="text" value={imei} onChange={(e) => setImei(e.target.value)} style={{ width: '100%', padding: '8px' }} />
                </div>
              )}
              {showPhoneNumber && (
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>Telefon No</label>
                  <input type="text" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} style={{ width: '100%', padding: '8px' }} />
                </div>
              )}
              {showPurchaseDate && (
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>Satınalma Tarihi</label>
                  <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} style={{ width: '100%', padding: '8px' }} />
                </div>
              )}
              {showWarrantyStatus && (
                <div>
                  <label style={{ display: 'block', marginBottom: '5px' }}>Garanti Durumu</label>
                  <input type="text" value={warrantyStatus} onChange={(e) => setWarrantyStatus(e.target.value)} style={{ width: '100%', padding: '8px' }} />
                </div>
              )}
            </div>

            {showDescription && (
              <div>
                <label style={{ display: 'block', marginBottom: '5px' }}>Açıklama</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} style={{ width: '100%', padding: '8px', minHeight: '60px' }} />
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
              <button type="submit" style={{ padding: '8px 16px', backgroundColor: '#007bff', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Kaydet</button>
              <button type="button" onClick={handleCancelForm} style={{ padding: '8px 16px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>İptal</button>
            </div>
          </form>
        </div>
      )}

      {/* ALT KISIM: Kalem Listesi ve Butonlar (Adım 12) */}
      {(!assignment.items || assignment.items.length === 0) ? (
        <p style={{ color: 'gray' }}>Henüz kalem eklenmedi</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {assignment.items.map(item => (
            <div key={item.id} style={{ 
              border: '1px solid #ccc', 
              padding: '15px', 
              borderRadius: '8px', 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              backgroundColor: item.returnedAt ? '#f0f0f0' : 'white' 
            }}>
              <div style={{ lineHeight: '1.5' }}>
                <strong style={{ fontSize: '16px', color: '#007bff' }}>{item.itemType}</strong>
                {item.brandModel && <span> - {item.brandModel}</span>}
                {item.serialNumber && <span> - Seri No: {item.serialNumber}</span>}
                {item.imei && <span> - IMEI: {item.imei}</span>}
                {item.phoneNumber && <span> - Tel: {item.phoneNumber}</span>}
                {item.purchaseDate && <span> - Satınalma: {new Date(item.purchaseDate).toLocaleDateString('tr-TR')}</span>}
                {item.warrantyStatus && <span> - Garanti: {item.warrantyStatus}</span>}
                {item.description && <div style={{ color: '#555', marginTop: '5px' }}><em>Açıklama: {item.description}</em></div>}
                
                <div style={{ marginTop: '8px', fontWeight: 'bold', color: item.returnedAt ? '#28a745' : '#dc3545' }}>
                  {item.returnedAt 
                    ? `İade edildi: ${new Date(item.returnedAt).toLocaleDateString('tr-TR')}` 
                    : 'İade edilmedi'}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                {/* ADIM 12: Sadece iade edilmemişse "İade Al" butonunu göster */}
                {!item.returnedAt && (
                  <button 
                    onClick={() => handleReturnItem(item.id)} 
                    style={{ padding: '8px 12px', backgroundColor: '#ffc107', color: 'black', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}
                  >
                    İade Al
                  </button>
                )}
                {/* ADIM 12: Sil butonu her zaman aktif (confirm modal kaldırıldı) */}
                <button 
                  onClick={() => handleDeleteItem(item.id)} 
                  style={{ padding: '8px 12px', backgroundColor: '#343a40', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}