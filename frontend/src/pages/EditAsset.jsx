import { useEffect, useState } from 'react';
import axios from 'axios';
import { useParams, useNavigate } from 'react-router-dom';
const BACKEND_URL = `http://${window.location.hostname}:3000`;
export default function EditAsset() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    model: '',
    serialNumber: '',
    purchaseDate: '',
    status: 'In Storage',
    categoryId: '',
    locationId: ''
  });

  // Sayfa açılınca mevcut veriyi çek
  useEffect(() => {
    const fetchAsset = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`${BACKEND_URL}/assets/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        const asset = res.data;
        // Tarihi <input type="date"> formatına (YYYY-MM-DD) çevir
        const formattedDate = asset.purchaseDate 
          ? new Date(asset.purchaseDate).toISOString().split('T')[0] 
          : '';

        setFormData({
          name: asset.name,
          brand: asset.brand,
          model: asset.model,
          serialNumber: asset.serialNumber,
          purchaseDate: formattedDate,
          status: asset.status,
          categoryId: asset.categoryId,
          locationId: asset.locationId
        });
      } catch (err) {
        console.error("Cihaz bulunamadı:", err);
        setError("Cihaz verileri yüklenemedi.");
      } finally {
        setLoading(false);
      }
    };

    fetchAsset();
  }, [id]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const token = localStorage.getItem('token');
      const data = new FormData();
      
      data.append('name', formData.name);
      data.append('brand', formData.brand);
      data.append('model', formData.model);
      data.append('serialNumber', formData.serialNumber);
      if (formData.purchaseDate) data.append('purchaseDate', formData.purchaseDate);
      data.append('status', formData.status);
      data.append('categoryId', formData.categoryId);
      data.append('locationId', formData.locationId);
      
      // Sadece yeni bir fotoğraf seçildiyse gönder
      if (file) {
        data.append('mainPhoto', file);
      }

      await axios.put(`${BACKEND_URL}/assets/${id}`, data, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      // Başarılı olursa Cihaz Detay sayfasına geri dön
      navigate(`/assets/${id}`);
    } catch (err) {
      console.error("Güncelleme hatası:", err);
      setError("Asset update failed");
    }
  };

  if (loading) return <p style={{ padding: '20px' }}>Loading...</p>;

  return (
    <div style={{ padding: '20px', maxWidth: '500px', fontFamily: 'sans-serif' }}>
      <h2>Edit Asset</h2>
      
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        
        <div><label>Name:</label><br /><input type="text" name="name" value={formData.name} onChange={handleChange} required style={{ width: '100%', padding: '8px' }} /></div>
        <div><label>Brand:</label><br /><input type="text" name="brand" value={formData.brand} onChange={handleChange} required style={{ width: '100%', padding: '8px' }} /></div>
        <div><label>Model:</label><br /><input type="text" name="model" value={formData.model} onChange={handleChange} required style={{ width: '100%', padding: '8px' }} /></div>
        <div><label>Serial Number:</label><br /><input type="text" name="serialNumber" value={formData.serialNumber} onChange={handleChange} required style={{ width: '100%', padding: '8px' }} /></div>
        <div><label>Purchase Date:</label><br /><input type="date" name="purchaseDate" value={formData.purchaseDate} onChange={handleChange} style={{ width: '100%', padding: '8px' }} /></div>
        
        <div>
          <label>Status:</label><br />
          <select name="status" value={formData.status} onChange={handleChange} style={{ width: '100%', padding: '8px' }}>
            <option value="In Storage">In Storage</option>
            <option value="In Use">In Use</option>
            <option value="Faulty">Faulty</option>
            <option value="Lost">Lost</option>
            <option value="Under Maintenance">Under Maintenance</option>
          </select>
        </div>

        <div><label>Category ID:</label><br /><input type="number" name="categoryId" value={formData.categoryId} onChange={handleChange} required style={{ width: '100%', padding: '8px' }} /></div>
        <div><label>Location ID:</label><br /><input type="number" name="locationId" value={formData.locationId} onChange={handleChange} required style={{ width: '100%', padding: '8px' }} /></div>
        
        <div>
          <label>Yeni Fotoğraf Yükle (Eskisini değiştirmek istersen):</label><br />
          <input type="file" accept="image/*" onChange={handleFileChange} style={{ width: '100%' }} />
        </div>

        {error && <p style={{ color: 'red', margin: 0 }}>{error}</p>}

        <button type="submit" style={{ padding: '10px', backgroundColor: '#ffc107', color: 'black', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>
          Update Asset
        </button>

      </form>
    </div>
  );
}