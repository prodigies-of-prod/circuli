const axios = require('axios');

// Compute whether to log LLM responses.
// If LOG_LLM_RESPONSE is explicitly set to 'true' we enable it.
// If it's unset and we're in development, enable by default to aid debugging.
const rawLogEnv = process.env.LOG_LLM_RESPONSE;
const isDev = process.env.NODE_ENV === 'development';
const shouldLogLLMResponse = (rawLogEnv === 'true') || (typeof rawLogEnv === 'undefined' && isDev);

// Echo current settings so it's easy to confirm at startup
console.log('visionService - LOG_LLM_RESPONSE (raw)=', rawLogEnv || 'unset', '- computed=', shouldLogLLMResponse);

/**
 * Analyze an image (base64 content) using OpenRouter LLM API and return a
 * normalized suggestion object: { name: string, description: string, specifications: string }
 *
 * @param {string} base64Image - base64 encoded image content (no data: prefix)
 */
async function analyzeImage(base64Image) {
  if (!base64Image) throw new Error('No image content provided');

  // Ensure we have the OpenRouter API key
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY environment variable is required');
  }

  // Prepare the image URL for the LLM
  const imageUrl = `data:image/jpeg;base64,${base64Image}`;

  // Construct the prompt for product analysis
  const prompt = `You are a renting platform ai-bot, who helps users to create product description and specification from product image.
  Analyze this image of a product and extract the following information. Be accurate and only provide information you can clearly see. If you're uncertain about any field, return null for that field.

Please respond with ONLY a valid JSON object in this exact format:
{
  "name": "string - the product name/title",
  "description": "string - a detailed description of the product, its condition, and notable features",
  "specifications": "string - technical specifications, dimensions, brand, model, materials, etc."
}

Rules:
- Product name should be concise and descriptive
- Description should be 2-3 sentences about what the product is and its condition. Do not caption the image. Tone should be of description.
- Specifications should include brand, model, dimensions, materials, or any technical details visible
- If you cannot clearly determine any field, use null
- Do not make up or guess information
- Respond with valid JSON only`;

  const requestPayload = {
    model: "x-ai/grok-4-fast:free",
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: prompt
          },
          {
            type: "image_url",
            image_url: {
              url: imageUrl
            }
          }
        ]
      }
    ],
    max_tokens: 500,
    temperature: 0.3
  };

  let result;
  try {
    const response = await axios.post('https://openrouter.ai/api/v1/chat/completions', requestPayload, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://rental-app.com',
        'X-Title': 'Rental App Product Analysis'
      },
      timeout: 30000 // 30 second timeout
    });

    result = response.data;
  } catch (err) {
    console.error('visionService.analyzeImage error:', err?.response?.data || err.message);
    throw new Error(`LLM API call failed: ${err?.response?.data?.error?.message || err.message}`);
  }

  // Conditional logging: set LOG_LLM_RESPONSE=true to enable
  if (shouldLogLLMResponse) {
    try {
      const out = JSON.stringify(result, null, 2);
      console.log('visionService - raw LLM API response:\n', out);
    } catch (stringifyErr) {
      console.log('visionService - raw LLM API response (non-stringifiable object):', result);
    }
  }

  // Extract the response content
  if (!result.choices || !result.choices[0] || !result.choices[0].message) {
    throw new Error('Invalid response format from LLM API');
  }

  const content = result.choices[0].message.content;
  
  // Parse the JSON response
  let parsedResponse;
  try {
    // Clean the content to extract JSON
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in LLM response');
    }
    parsedResponse = JSON.parse(jsonMatch[0]);
  } catch (parseErr) {
    console.error('Failed to parse LLM JSON response:', content);
    throw new Error('Invalid JSON format in LLM response');
  }

  // Validate and normalize the response
  const name = parsedResponse.name && typeof parsedResponse.name === 'string' ? parsedResponse.name.trim() : '';
  const description = parsedResponse.description && typeof parsedResponse.description === 'string' ? parsedResponse.description.trim() : '';
  const specifications = parsedResponse.specifications && typeof parsedResponse.specifications === 'string' ? parsedResponse.specifications.trim() : '';

  // Format product name: capitalize each word if provided
  const formatName = (raw) => {
    if (!raw) return '';
    return raw.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  };

  return {
    name: formatName(name),
    description: description,
    specifications: specifications,
    rawLLMResult: result
  };
}

module.exports = { analyzeImage };
