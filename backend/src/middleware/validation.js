const Joi = require('joi');

// Validation schemas
const schemas = {
  register: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    first_name: Joi.string().min(2).max(50).required(),
    last_name: Joi.string().min(1).max(50).required(),
    phone: Joi.string().pattern(/^[0-9+\-\s()]+$/).optional()
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  }),

  product: Joi.object({
    name: Joi.string().min(2).max(100).required(),
    description: Joi.string().max(1000).optional(),
    category_id: Joi.string().uuid().required(),
    daily_rate: Joi.number().positive().required(),
    security_deposit: Joi.number().min(0).optional(),
    condition: Joi.string().valid('excellent', 'good', 'fair', 'poor').default('good'),
    images: Joi.array().items(Joi.string()).optional(),
    specifications: Joi.string().max(1000).allow('', null).optional(),
    location: Joi.object({
      address: Joi.string().required()
    }).required(),
    latitude: Joi.number().min(-90).max(90).allow(null).optional(),
    longitude: Joi.number().min(-180).max(180).allow(null).optional(),
    tags: Joi.array().items(Joi.string()).optional()
  }),

  updateProfile: Joi.object({
    first_name: Joi.string().min(2).max(50).optional(),
    last_name: Joi.string().min(2).max(50).optional(),
    phone: Joi.string().pattern(/^[0-9+\-\s()]+$/).optional(),
    profile_image_url: Joi.string().uri().optional()
  }),

  changePassword: Joi.object({
    current_password: Joi.string().required(),
    new_password: Joi.string().min(6).required()
  }),

  rentalRequest: Joi.object({
    start_date: Joi.date().iso().required(),
    end_date: Joi.date().iso().min(Joi.ref('start_date')).required(),
    total_price: Joi.number().positive().required(),
    security_deposit: Joi.number().min(0).optional(),
    message: Joi.string().max(500).optional()
  }),

  rentalRequestUpdate: Joi.object({
    status: Joi.string().valid('accepted', 'declined').required(),
    message: Joi.string().max(500).allow('', null).optional(),
    pickup_time_slot: Joi.string().valid('morning', 'afternoon', 'evening').when('status', {
      is: 'accepted',
      then: Joi.required(),
      otherwise: Joi.optional()
    })
  })
};

const validate = (schema) => {
  return (req, res, next) => {
    console.log('=== VALIDATION DEBUG ===');
    console.log('Validating schema:', schema.describe().keys);
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    
    const { error } = schema.validate(req.body);
    
    if (error) {
      console.log('Validation errors:', error.details);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message
        }))
      });
    }
    
    console.log('Validation passed!');
    next();
  };
};

module.exports = {
  schemas,
  validate
};
