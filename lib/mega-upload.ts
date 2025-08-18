import { Storage } from 'megajs'

interface UploadResult {
  success: boolean
  url: string
  filename: string
  fileId: string
}

class MegaUploader {
  private storage: any = null
  private isLoggedIn: boolean = false

  async login(): Promise<any> {
    if (this.isLoggedIn && this.storage) {
      // Verify the connection is still valid
      try {
        await this.storage.root
        return this.storage
      } catch (error) {
        console.log('Storage connection invalid, re-authenticating...')
        this.isLoggedIn = false
        this.storage = null
      }
    }

    try {
      console.log('Authenticating with MEGA...')
      this.storage = await new Storage({
        email: process.env.MEGA_EMAIL!,
        password: process.env.MEGA_PASSWORD!,
        keepalive: false
      }).ready

      this.isLoggedIn = true
      console.log('MEGA authentication successful')
      return this.storage
    } catch (error) {
      console.error('MEGA login failed:', error)
      throw new Error('Failed to authenticate with MEGA')
    }
  }

  async ensureResumeFolder(): Promise<any> {
    const storage = await this.login()
    
    // Check if resumes folder exists
    let resumeFolder = storage.root.children?.find((child: any) => 
      child.name === 'resumes' && child.directory
    )

    // Create resumes folder if it doesn't exist
    if (!resumeFolder) {
      resumeFolder = await storage.root.mkdir('resumes')
    }

    return resumeFolder
  }

  async uploadResume(fileBuffer: Buffer, filename: string): Promise<UploadResult> {
    try {
      console.log(`Starting upload for file: ${filename}, size: ${fileBuffer.length} bytes`)
      
      const resumeFolder = await this.ensureResumeFolder()
      console.log('Resume folder ready')
      
      // Upload file to resumes folder using .complete to get the file object
      console.log('Starting file upload...')
      const uploadResult = resumeFolder.upload(filename, fileBuffer)
      
      if (!uploadResult || !uploadResult.complete) {
        throw new Error('Upload operation failed to return expected object')
      }
      
      const uploadedFile = await uploadResult.complete
      console.log('File uploaded successfully, generating link...')
      
      if (!uploadedFile || typeof uploadedFile.link !== 'function') {
        throw new Error('Uploaded file object is invalid or missing link method')
      }
      
      // Get shareable link from the file object
      const link = await uploadedFile.link()
      console.log('Share link generated successfully')
      
      if (!link || typeof link !== 'string') {
        throw new Error('Failed to generate valid share link')
      }
      
      return {
        success: true,
        url: link,
        filename: filename,
        fileId: uploadedFile.nodeId || 'unknown'
      }
    } catch (error) {
      console.error('MEGA upload failed:', error)
      throw new Error(`Failed to upload to MEGA: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  async deleteFile(fileId: string): Promise<boolean> {
    try {
      const storage = await this.login()
      const file = storage.files[fileId]
      if (file) {
        await file.delete()
        return true
      }
      return false
    } catch (error) {
      console.error('MEGA delete failed:', error)
      return false
    }
  }
}

// Export singleton instance
const megaUploader = new MegaUploader()
export default megaUploader