import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { downloadInventoryExcel, downloadProductsExcel, downloadSalesExcel, uploadInventoryExcel, uploadProductsExcel } from '../services/api';
import { FileSpreadsheet, Download, Upload, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

function DownloadCard({ title, description, onDownload, disabled }) {
  const [loading, setLoading] = useState(false);
  const handle = async () => {
    setLoading(true);
    try {
      const { data, headers } = await onDownload();
      const url = URL.createObjectURL(new Blob([data]));
      const a = document.createElement('a'); a.href = url;
      a.download = `${title.toLowerCase().replace(/ /g, '_')}_${Date.now()}.xlsx`;
      a.click(); URL.revokeObjectURL(url);
      toast.success(`${title} downloaded`);
    } catch { toast.error('Download failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="card">
      <div className="flex items-start gap-4">
        <div className="bg-green-50 p-3 rounded-xl"><FileSpreadsheet size={24} className="text-green-600" /></div>
        <div className="flex-1">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-gray-500 mt-1">{description}</p>
          <button onClick={handle} disabled={loading || disabled} className="btn-primary flex items-center gap-2 mt-4 text-sm">
            <Download size={15} />{loading ? 'Downloading...' : 'Download .xlsx'}
          </button>
        </div>
      </div>
    </div>
  );
}

function UploadCard({ title, description, onUpload, templateNote }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const onDrop = useCallback(async (files) => {
    if (!files[0]) return;
    setLoading(true); setResult(null);
    try {
      const { data } = await onUpload(files[0]);
      setResult({ success: true, ...data });
      toast.success(`Upload complete: ${data.updated} updated, ${data.created} created`);
    } catch (err) {
      setResult({ success: false, error: err.response?.data?.error || 'Upload failed' });
      toast.error('Upload failed');
    } finally { setLoading(false); }
  }, [onUpload]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'text/csv': ['.csv'] }, multiple: false });

  return (
    <div className="card">
      <div className="flex items-start gap-4 mb-4">
        <div className="bg-blue-50 p-3 rounded-xl"><Upload size={24} className="text-blue-600" /></div>
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-gray-500 mt-1">{description}</p>
          {templateNote && <p className="text-xs text-orange-600 mt-1 font-medium">{templateNote}</p>}
        </div>
      </div>

      <div {...getRootProps()} className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${isDragActive ? 'border-black bg-gray-50' : 'border-gray-200 hover:border-gray-400'}`}>
        <input {...getInputProps()} />
        {loading ? (
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black mx-auto" />
        ) : (
          <>
            <Upload size={24} className="mx-auto text-gray-400 mb-2" />
            <p className="text-sm font-medium">{isDragActive ? 'Drop file here' : 'Drag & drop or click to upload'}</p>
            <p className="text-xs text-gray-400 mt-1">Supports .xlsx and .csv</p>
          </>
        )}
      </div>

      {result && (
        <div className={`mt-4 p-4 rounded-xl ${result.success ? 'bg-green-50 border border-green-100' : 'bg-red-50 border border-red-100'}`}>
          {result.success ? (
            <div>
              <div className="flex items-center gap-2 text-green-700 font-medium mb-2">
                <CheckCircle size={16} />Upload Successful
              </div>
              <p className="text-sm text-green-600">Updated: {result.updated} | Created: {result.created}</p>
              {result.errors?.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs font-medium text-yellow-700">Warnings ({result.errors.length}):</p>
                  {result.errors.slice(0, 3).map((e, i) => <p key={i} className="text-xs text-yellow-600">{JSON.stringify(e)}</p>)}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-red-700"><XCircle size={16} />{result.error}</div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ExcelPage() {
  const { can } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Excel Tools</h1>
        <p className="text-gray-500 text-sm">Upload and download inventory, product, and sales data in Excel format</p>
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3">
        <AlertCircle size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-700">
          <strong>Template Format:</strong> Download an existing file first to see the required column format, then upload your modified version.
        </div>
      </div>

      {/* Downloads */}
      <div>
        <h2 className="font-semibold text-lg mb-3">Downloads</h2>
        <div className="grid lg:grid-cols-3 gap-4">
          <DownloadCard title="Inventory Report" description="Current stock levels across all products, sizes, and warehouses." onDownload={downloadInventoryExcel} />
          <DownloadCard title="Product Catalog" description="Full Nike product catalog with pricing, categories, and details." onDownload={downloadProductsExcel} />
          <DownloadCard title="Sales Data" description="All sales orders with revenue, channel, and regional breakdown." onDownload={downloadSalesExcel} />
        </div>
      </div>

      {/* Uploads */}
      {can('write') && (
        <div>
          <h2 className="font-semibold text-lg mb-3">Uploads</h2>
          <div className="grid lg:grid-cols-2 gap-4">
            <UploadCard
              title="Upload Inventory"
              description="Bulk update inventory quantities by uploading an Excel file."
              onUpload={uploadInventoryExcel}
              templateNote="Required columns: SKU, Size, Quantity, Warehouse"
            />
            <UploadCard
              title="Upload Products"
              description="Bulk create or update products from an Excel file."
              onUpload={uploadProductsExcel}
              templateNote="Required columns: SKU, Name, Price | Optional: Category, Gender, Color, Description"
            />
          </div>
        </div>
      )}
    </div>
  );
}
