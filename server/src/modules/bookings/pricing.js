import { env } from '../../config/env.js';

export const calculatePricing = (service, { isEmergency = false } = {}) => {
  const basePrice = service.basePrice;
  const visitFee = env.VISIT_FEE;
  const emergencyFee = isEmergency ? env.EMERGENCY_FEE : 0;
  return {
    basePrice,
    visitFee,
    emergencyFee,
    totalPrice: basePrice + visitFee + emergencyFee
  };
};
