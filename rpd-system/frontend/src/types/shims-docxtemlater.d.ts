// frontend/src/types/shims-docxtemplater.d.ts
// Минимальные объявления типов, чтобы TypeScript (strict) не ругался на CommonJS-пакеты.

declare module "pizzip" {
    const PizZip: any;
    export default PizZip;
  }
  
  declare module "docxtemplater" {
    const Docxtemplater: any;
    export default Docxtemplater;
  }