import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import fs from "fs";
import { GoogleGenerativeAI } from "@google/generative-ai";

export class ResumeParserTool extends Tool {
  name = "parse_resume";
  description = `Parse a resume file to extract structured candidate information.
  This tool directly processes resume files using AI to extract name, email, phone, skills, experience, etc.`;
  
  schema = z.object({
    filePath: z.string().describe("Full path to the resume file to parse"),
    fileName: z.string().describe("Name of the resume file"),
  });

  private genAI: GoogleGenerativeAI;

  constructor() {
    super();
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      // Read the file from the temporary path
      const fileBuffer = fs.readFileSync(args.filePath);
      
      // Convert file to format suitable for Gemini
      const filePart = await this.fileToGenerativePart(fileBuffer, args.fileName);
      
      // Use Gemini to parse the resume directly
      const model = this.genAI.getGenerativeModel({ 
        model: "gemini-2.0-flash-exp",
        generationConfig: {
          temperature: 0,
          topP: 0.95,
          topK: 20,
          maxOutputTokens: 1024,
        }
      });

      const prompt = this.createResumeParsingPrompt();

      // Parse resume with AI
      const result = await model.generateContent([
        { text: prompt },
        filePart
      ]);

      const response = await result.response;
      const text = response.text();

      // Parse AI response
      let jsonText = text.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const parsedData = JSON.parse(jsonText);

      // Clean and validate the parsed data
      const candidateData = {
        name: parsedData.name || '',
        email: parsedData.email || '',
        phone: parsedData.phone || '',
        location: parsedData.location || '',
        experienceYears: Math.max(0, Math.min(50, parseInt(parsedData.experience) || 0)),
        skills: Array.isArray(parsedData.skills) ? parsedData.skills.slice(0, 20) : [],
        summary: parsedData.summary || '',
        education: parsedData.education || '',
        linkedinUrl: parsedData.linkedinUrl || '',
        githubUrl: parsedData.githubUrl || '',
        portfolioUrl: parsedData.portfolioUrl || '',
      };

      return JSON.stringify({
        success: true,
        data: candidateData,
      }, null, 2);

    } catch (error) {
      console.error("Error parsing resume:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to parse resume",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  private async fileToGenerativePart(fileBuffer: Buffer, fileName: string) {
    const base64Data = fileBuffer.toString('base64');
    
    let mimeType = this.getMimeType(fileName);
    
    return {
      inlineData: {
        data: base64Data,
        mimeType: mimeType,
      },
    };
  }

  private createResumeParsingPrompt(): string {
    return `Extract candidate information from this resume. Return JSON only:
{
  "name": "<full name>",
  "email": "<email address>",
  "phone": "<phone number>",
  "location": "<city, state/country>",
  "experience": <years of experience as number>,
  "skills": ["<skill1>", "<skill2>", ...],
  "summary": "<brief professional summary>",
  "education": "<highest education>",
  "linkedinUrl": "<linkedin URL if found>",
  "githubUrl": "<github URL if found>",
  "portfolioUrl": "<portfolio URL if found>"
}

Guidelines:
- Extract exact information from resume
- Experience should be total years as a number
- Skills should be specific technologies, tools, or expertise areas
- Use "Not specified" for missing fields except arrays (use empty array [])
- Estimate experience if exact years not stated
- Summary should be 1-2 sentences about the candidate's background`;
  }

  private getMimeType(fileName: string): string {
    const extension = fileName.toLowerCase().split('.').pop();
    switch (extension) {
      case 'pdf':
        return 'application/pdf';
      case 'docx':
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'doc':
        return 'application/msword';
      case 'txt':
        return 'text/plain';
      default:
        return 'application/octet-stream';
    }
  }
}