const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const path = require('path');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  // Specify project root if needed (usually __dirname is sufficient)
  projectRoot: __dirname,
  
  // If you need to specify watch folders (for monorepos or shared code)
  watchFolders: [
    // path.resolve(__dirname, '../shared'), // Example: shared code folder
    // path.resolve(__dirname, '../../packages'), // Example: packages folder
  ],
  
  transformer: {
    babelTransformerPath: require.resolve('react-native-svg-transformer'),
  },
  
  resolver: {
    assetExts: getDefaultConfig(__dirname).resolver.assetExts.filter(ext => ext !== 'svg'),
    sourceExts: [...getDefaultConfig(__dirname).resolver.sourceExts, 'svg'],
    
    // If you need to resolve modules from specific paths
    // nodeModulesPaths: [
    //   path.resolve(__dirname, 'node_modules'),
    //   path.resolve(__dirname, '../node_modules'), // Example: parent node_modules
    // ],
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
