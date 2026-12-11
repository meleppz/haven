-- Midtrans integration: which gateway owns the invoice, plus its QR image / e-wallet link.
ALTER TABLE "Invoice" ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'SIM';
ALTER TABLE "Invoice" ADD COLUMN "payUrl" TEXT;
