// Alles in dit bestand wordt voor iedere bezoeker leesbaar. Neem nooit de
// hele omgeving over. De browser gebruikt alleen deze twee openbare waarden.
const { CLOUDINARY_CLOUD_NAME = '', CLOUDINARY_UPLOAD_PRESET = '' } = process.env
const config = {
    cloudinaryCloudName: CLOUDINARY_CLOUD_NAME,
    cloudinaryUploadPreset: CLOUDINARY_UPLOAD_PRESET
}
console.log('const CONFIG = ' + JSON.stringify(config) + ';')
