import { v2 as cloudinary } from 'cloudinary'

interface UploadResult {
  success: boolean
  url: string
  filename: string
  fileId: string
}

class CloudinaryUploader {
  private isConfigured: boolean = false

  private configure(): void {
    if (!this.isConfigured) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
        api_key: process.env.CLOUDINARY_API_KEY!,
        api_secret: process.env.CLOUDINARY_API_SECRET!,
        secure: true
      })
      this.isConfigured = true
    }
  }

  async uploadResume(fileBuffer: Buffer, filename: string): Promise<UploadResult> {
    try {
      this.configure()
      
      console.log(`Starting upload for file: ${filename}, size: ${fileBuffer.length} bytes`)
      
      // Determine MIME type from filename
      const ext = filename.toLowerCase().split('.').pop() || 'pdf'
      let mimeType = 'application/pdf' // default
      
      switch (ext) {
        case 'pdf':
          mimeType = 'application/pdf'
          break
        case 'doc':
          mimeType = 'application/msword'
          break
        case 'docx':
          mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          break
        case 'txt':
          mimeType = 'text/plain'
          break
      }
      
      // Convert buffer to base64
      const base64Data = `data:${mimeType};base64,${fileBuffer.toString('base64')}`
      
      // Upload to Cloudinary in the resumes folder
      const uploadResult = await cloudinary.uploader.upload(base64Data, {
        folder: 'resumes',
        public_id: `${filename.replace(/\.[^/.]+$/, '')}_${Date.now()}`,
        resource_type: 'raw', // For non-image files
        use_filename: true,
        unique_filename: false
      })

      console.log('File uploaded successfully to Cloudinary')
      
      return {
        success: true,
        url: uploadResult.secure_url,
        filename: filename,
        fileId: uploadResult.public_id
      }
    } catch (error) {
      console.error('Cloudinary upload failed:', error)
      throw new Error(`Failed to upload to Cloudinary: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async deleteFile(publicId: string): Promise<boolean> {
    try {
      this.configure()
      
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'raw'
      })
      
      return result.result === 'ok'
    } catch (error) {
      console.error('Cloudinary delete failed:', error)
      return false
    }
  }

  // Generate a direct download URL that forces download instead of opening in browser
  getDownloadUrl(publicId: string, filename: string): string {
    this.configure()
    
    return cloudinary.url(publicId, {
      resource_type: 'raw',
      flags: 'attachment',
      sign_url: true,
      // Use the public ID as is, Cloudinary will handle the download
    })
  }
}

// Export singleton instance
const cloudinaryUploader = new CloudinaryUploader()
export default cloudinaryUploader