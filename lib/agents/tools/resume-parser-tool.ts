import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import fs from "fs";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GEMINI_MODEL } from '@/lib/ai-models'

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
      // Try primary parsing method first
      const primaryResult = await this.primaryParse(args);
      if (primaryResult.success) {
        return JSON.stringify(primaryResult);
      }

      console.log("Primary parsing failed, attempting fallback...");

      // Try fallback parsing methods
      const fallbackResult = await this.fallbackParse(args);
      return JSON.stringify(fallbackResult);

    } catch (error) {
      console.error("Error parsing resume:", error);
      return JSON.stringify({
        success: false,
        error: "Failed to parse resume with all methods",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  private async primaryParse(args: z.infer<typeof this.schema>): Promise<any> {
    try {
      // Read the file from the temporary path
      const fileBuffer = fs.readFileSync(args.filePath);

      // Convert file to format suitable for Gemini
      const filePart = await this.fileToGenerativePart(fileBuffer, args.fileName);

      // Use Gemini to parse the resume directly
      const model = this.genAI.getGenerativeModel({
        model: GEMINI_MODEL,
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

      return {
        success: true,
        data: candidateData,
        method: 'primary'
      };

    } catch (error) {
      console.error("Primary parsing failed:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        method: 'primary'
      };
    }
  }

  private async fallbackParse(args: z.infer<typeof this.schema>): Promise<any> {
    const fallbackMethods = [
      () => this.fallbackWithSimplifiedPrompt(args),
      () => this.fallbackWithStructuredExtraction(args),
      () => this.fallbackWithBasicParsing(args)
    ];

    for (let i = 0; i < fallbackMethods.length; i++) {
      try {
        console.log(`Attempting fallback method ${i + 1}...`);
        const result = await fallbackMethods[i]();
        if (result.success) {
          return result;
        }
      } catch (error) {
        console.error(`Fallback method ${i + 1} failed:`, error);
      }
    }

    // If all methods fail, return minimal data
    return this.createMinimalFallback(args);
  }

  private async fallbackWithSimplifiedPrompt(args: z.infer<typeof this.schema>): Promise<any> {
    try {
      const fileBuffer = fs.readFileSync(args.filePath);
      const filePart = await this.fileToGenerativePart(fileBuffer, args.fileName);

      const model = this.genAI.getGenerativeModel({
        model: GEMINI_MODEL,
        generationConfig: {
          temperature: 0.1,
          topP: 0.8,
          topK: 10,
          maxOutputTokens: 512,
        }
      });

      const simplifiedPrompt = `Extract basic info from this resume. Return only JSON:
{
  "name": "Full Name",
  "email": "email@example.com",
  "skills": ["skill1", "skill2"],
  "experience": 5
}`;

      const result = await model.generateContent([
        { text: simplifiedPrompt },
        filePart
      ]);

      const response = await result.response;
      const text = response.text();

      let jsonText = text.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const parsedData = JSON.parse(jsonText);

      const candidateData = {
        name: parsedData.name || 'Resume Candidate',
        email: parsedData.email || '',
        phone: '',
        location: '',
        experienceYears: Math.max(0, Math.min(50, parseInt(parsedData.experience) || 0)),
        skills: Array.isArray(parsedData.skills) ? parsedData.skills.slice(0, 10) : [],
        summary: 'Parsed with simplified method',
        education: '',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
      };

      return {
        success: true,
        data: candidateData,
        method: 'simplified_prompt'
      };

    } catch (error) {
      throw new Error(`Simplified prompt fallback failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async fallbackWithStructuredExtraction(args: z.infer<typeof this.schema>): Promise<any> {
    try {
      const fileBuffer = fs.readFileSync(args.filePath);
      const filePart = await this.fileToGenerativePart(fileBuffer, args.fileName);

      const model = this.genAI.getGenerativeModel({
        model: GEMINI_MODEL,
        generationConfig: {
          temperature: 0,
          topP: 0.9,
          topK: 5,
          maxOutputTokens: 256,
        }
      });

      const structuredPrompt = `Extract from resume:
1. Name: [extract name]
2. Email: [extract email]
3. Skills: [list 3-5 main skills]
4. Years of experience: [number]

Format as JSON only.`;

      const result = await model.generateContent([
        { text: structuredPrompt },
        filePart
      ]);

      const response = await result.response;
      const text = response.text();

      // Try to extract data even from non-JSON response
      const nameMatch = text.match(/name[\":][\s]*[\"']?([^\"'\n,}]+)/i);
      const emailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
      const skillsMatch = text.match(/skills?[\":][\s]*\[([^\]]+)\]/i);
      const experienceMatch = text.match(/(?:experience|years?)[\":][\s]*(\d+)/i);

      const candidateData = {
        name: nameMatch?.[1]?.trim() || 'Resume Candidate',
        email: emailMatch?.[1] || '',
        phone: '',
        location: '',
        experienceYears: experienceMatch ? parseInt(experienceMatch[1]) : 0,
        skills: skillsMatch ? skillsMatch[1].split(',').map(s => s.trim().replace(/[\"']/g, '')) : [],
        summary: 'Parsed with structured extraction',
        education: '',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
      };

      return {
        success: true,
        data: candidateData,
        method: 'structured_extraction'
      };

    } catch (error) {
      throw new Error(`Structured extraction fallback failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async fallbackWithBasicParsing(args: z.infer<typeof this.schema>): Promise<any> {
    try {
      const fileBuffer = fs.readFileSync(args.filePath);
      const filePart = await this.fileToGenerativePart(fileBuffer, args.fileName);

      const model = this.genAI.getGenerativeModel({
        model: GEMINI_MODEL,
        generationConfig: {
          temperature: 0.2,
          topP: 0.7,
          maxOutputTokens: 128,
        }
      });

      const basicPrompt = `What is the person's name and email in this resume?`;

      const result = await model.generateContent([
        { text: basicPrompt },
        filePart
      ]);

      const response = await result.response;
      const text = response.text();

      // Extract basic information using regex
      const emailMatch = text.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
      const nameMatch = text.match(/(?:name is|named|called)\s+([A-Z][a-zA-Z\s]+)/i) ||
                       text.match(/([A-Z][a-z]+\s+[A-Z][a-z]+)/);

      const candidateData = {
        name: nameMatch?.[1]?.trim() || 'Resume Candidate',
        email: emailMatch?.[1] || '',
        phone: '',
        location: '',
        experienceYears: 0,
        skills: [],
        summary: 'Parsed with basic method - manual review recommended',
        education: '',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
      };

      return {
        success: true,
        data: candidateData,
        method: 'basic_parsing'
      };

    } catch (error) {
      throw new Error(`Basic parsing fallback failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private createMinimalFallback(args: z.infer<typeof this.schema>): any {
    return {
      success: true,
      data: {
        name: `Candidate from ${args.fileName}`,
        email: '',
        phone: '',
        location: '',
        experienceYears: 0,
        skills: [],
        summary: 'Resume parsing failed - manual review required',
        education: '',
        linkedinUrl: '',
        githubUrl: '',
        portfolioUrl: '',
      },
      method: 'minimal_fallback',
      requiresManualReview: true
    };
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