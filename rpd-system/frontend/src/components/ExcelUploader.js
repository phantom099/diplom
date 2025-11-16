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

      {result && (
        <div className="result-section">
          <h2>📊 Результаты обработки</h2>
          <ResultDisplay data={result.data} />
        </div>
      )}
    </div>
  );
};

// Упрощенный и безопасный компонент для отображения результатов
const ResultDisplay = ({ data }) => {
  if (!data || !data.disciplines) return null;

  return (
    <div>
      <div className="result-summary">
        <div className="success-message">
          ✅ Успешно обработано дисциплин: <strong>{data.disciplines.length}</strong>
        </div>
        
        {data.validation && (
          <div className={`validation-summary ${data.validation.hasErrors ? 'has-errors' : 'no-errors'}`}>
            🔍 Валидных дисциплин: <strong>{data.validation.validDisciplines}</strong> / {data.validation.totalDisciplines}
            {data.validation.hasErrors && (
              <div className="errors-count">
                ❌ Ошибки в: {data.validation.errors.length} дисциплинах
              </div>
            )}
          </div>
        )}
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
              <th>Контроль</th>
            </tr>
          </thead>
          <tbody>
            {data.disciplines.map((discipline, index) => {
              const calculatedTotal = (discipline.lectures || 0) + (discipline.practical || 0) + (discipline.laboratory || 0);
              const hoursMatch = discipline.total === calculatedTotal;
              
              return (
                <tr key={index} className={!discipline.validation?.isValid ? 'row-invalid' : ''}>
                  <td>{index + 1}</td>
                  <td><strong>{discipline.name || 'Не указано'}</strong></td>
                  <td>{discipline.semester || 'Не указано'}</td>
                  <td>{discipline.lectures || 0}</td>
                  <td>{discipline.practical || 0}</td>
                  <td>{discipline.laboratory || 0}</td>
                  <td className="total-hours">{discipline.total || 0}</td>
                  <td className={hoursMatch ? 'hours-match' : 'hours-mismatch'}>
                    {calculatedTotal}
                  </td>
                  <td className="status">
                    {discipline.validation?.isValid ? '✅' : '❌'}
                  </td>
                  <td>{discipline.control || 'Не указано'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ExcelUploader;
