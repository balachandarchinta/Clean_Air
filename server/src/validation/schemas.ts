import { z } from 'zod';

export const personaSchema = z.enum(['family', 'commuter', 'student', 'workplace']);

export const dominantPollutantSchema = z.enum(['PM2.5', 'PM10', 'NO2', 'O3']);

export const observationCategorySchema = z.enum([
  'waste_burning',
  'construction_dust',
  'traffic_exhaust',
  'industrial_smoke',
  'generator_fumes',
]);

export const observationSeveritySchema = z.enum(['low', 'moderate', 'high']);

export const airContextSchema = z.object({
  locality: z.string().trim().min(2).max(120),
  usAqi: z.number().min(0).max(500),
  pm25: z.number().min(0).max(1000),
  pm10: z.number().min(0).max(2000),
  no2: z.number().min(0).max(1000),
  o3: z.number().min(0).max(1000),
  dominantPollutant: dominantPollutantSchema,
  temperatureC: z.number().min(-40).max(60),
  humidityPct: z.number().min(0).max(100),
  windKmh: z.number().min(0).max(200),
  persona: personaSchema,
  isSimulated: z.boolean(),
  safestWindowLabel: z.string().trim().max(80).optional(),
  peakSmogWindowLabel: z.string().trim().max(80).optional(),
});

export const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(600),
    context: airContextSchema,
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          text: z.string().trim().min(1).max(800),
        })
      )
      .max(10)
      .optional(),
  })
  .strict();

export const missionsRequestSchema = z
  .object({
    context: airContextSchema,
  })
  .strict();

export const completeMissionSchema = z
  .object({
    missionId: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
  })
  .strict();

/**
 * Intentionally strict so client-supplied cost, balance, or discount fields are rejected.
 */
export const redeemVoucherSchema = z
  .object({
    voucherId: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[a-z0-9-]+$/),
  })
  .strict();

export const triageRequestSchema = z
  .object({
    category: observationCategorySchema,
    locality: z.string().trim().min(2).max(120),
    landmark: z.string().trim().min(2).max(120),
    description: z.string().trim().min(5).max(500),
    severity: observationSeveritySchema,
    usAqi: z.number().min(0).max(500).optional(),
  })
  .strict();

export const createObservationSchema = triageRequestSchema;

export const joinChallengeSchema = z
  .object({
    challengeId: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[a-z0-9-]+$/),
  })
  .strict();
