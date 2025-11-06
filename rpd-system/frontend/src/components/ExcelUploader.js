import React, { useState } from 'react';
import axios from 'axios';
import './ExcelUploader.css';

const API_BASE = 'http://localhost:3001/api';

const ExcelUploader = () => {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
    setError(null);
  };

  const handleUpload = async () => {
    if (!file) {
      setError('❌ Пожалуйста, выберите файл');
      return;
    }

    setLoading(true);
    setError(null);
    
    const formData = new FormData();
    formData.append('excelFile', file);

    try {
      const response = await axios.post(`${API_BASE}/upload-excel`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setResult(response.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка загрузки файла');
    } finally {
      setLoading(false);
    }
  };

  const handleTestData = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE}/test-data`);
      setResult(response.data);
    } catch (err) {
      setError('Ошибка загрузки тестовых данных');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="excel-uploader">
      <h1>🎯 РПД Система - React Frontend</h1>
      
      <div className="upload-section">
        <h2>📤 Загрузите Excel файл с учебным планом</h2>
        <input 
          type="file" 
          onChange={handleFileChange}
          accept=".xlsx,.xls" 
          className="file-input"
        />
        <div className="buttons">
          <button onClick={handleUpload} disabled={loading} className="btn btn-primary">
            {loading ? '⏳ Загрузка...' : '📁 Загрузить файл'}
          </button>
          <button onClick={handleTestData} disabled={loading} className="btn btn-secondary">
            🧪 Тестовые данные
          </button>
        </div>
        
        {error && <div className="error-message">{error}</div>}
      </div>

      {result && <ResultDisplay data={result.data} />}
    </div>
  );
};

// Упрощенный компонент результата
const ResultDisplay = ({ data }) => {
  if (!data) return null;

  return (
    <div className="result-section">
      <h2>📊 Результаты обработки</h2>
      
      <div className="result-summary">
        <div className="success-message">
          ✅ Успешно обработано дисциплин: <strong>{data.disciplines.length}</strong>
        </div>
      </div>

      <div className="table-container">
        <table className="disciplines-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Дисциплина</th>
              <th>Семестр</th>
              <th>Лекции</th>
              <th>Практика</th>
              <th>Лабораторные</th>
              <th>Всего часов</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {data.disciplines.map((discipline, index) => (
              <tr key={index} className={!discipline.validation.isValid ? 'row-invalid' : ''}>
                <td>{index + 1}</td>
                <td><strong>{discipline.name}</strong></td>
                <td>{discipline.semester}</td>
                <td>{discipline.lectures}</td>
                <td>{discipline.practical}</td>
                <td>{discipline.laboratory}</td>
                <td className="total-hours">{discipline.total}</td>
                <td className="status">
                  {discipline.validation.isValid ? '✅' : '❌'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ExcelUploader;