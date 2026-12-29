import mongoose from 'mongoose';
import { AppError } from '../utils/asyncHandler.js';

export function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError('Invalid analysis identifier.', 400));
    }
    return next();
  };
}
