import mongoose, { Document, Schema } from 'mongoose';

export interface IIntegrationConfig extends Document {
  key: string; // 'default'
  email: {
    provider: 'resend' | 'smtp';
    resendApiKey?: string;
    senderEmail?: string;
    senderName?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpUser?: string;
    smtpPass?: string;
  };
  whatsapp: {
    enabled: boolean;
    phoneNumberId?: string;
    accessToken?: string;
    apiVersion?: string;
  };
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const IntegrationConfigSchema = new Schema<IIntegrationConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    email: {
      provider: { type: String, enum: ['resend', 'smtp'], default: 'resend' },
      resendApiKey: { type: String, trim: true },
      senderEmail: { type: String, trim: true },
      senderName: { type: String, trim: true, default: 'Userox Innovations' },
      smtpHost: { type: String, trim: true },
      smtpPort: { type: Number, default: 587 },
      smtpUser: { type: String, trim: true },
      smtpPass: { type: String, trim: true },
    },
    whatsapp: {
      enabled: { type: Boolean, default: false },
      phoneNumberId: { type: String, trim: true },
      accessToken: { type: String, trim: true },
      apiVersion: { type: String, trim: true, default: 'v19.0' },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'IntegrationConfigs' }
);

export const IntegrationConfig = mongoose.model<IIntegrationConfig>(
  'IntegrationConfig',
  IntegrationConfigSchema
);
