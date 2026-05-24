import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: 'http://localhost:8080/openapi.json', 
  
  output: 'src/api/client', 
  
  client: '@hey-api/client-fetch', 
});