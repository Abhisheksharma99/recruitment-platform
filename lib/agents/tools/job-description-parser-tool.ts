import { Tool } from "@langchain/core/tools";
import { z } from "zod";
import { GoogleGenerativeAI } from "@google/generative-ai";

export class JobDescriptionParserTool extends Tool {
  name = "parse_job_description";
  description = `Parse a job description text to extract structured job information including title, department, requirements, skills, etc.`;
  
  schema = z.object({
    jobDescription: z.string().describe("The full job description text to parse"),
  });

  private genAI: GoogleGenerativeAI;

  constructor() {
    super();
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  }

  async _call(args: z.infer<typeof this.schema>): Promise<string> {
    try {
      const model = this.genAI.getGenerativeModel({ 
        model: "gemini-2.0-flash-exp",
        generationConfig: {
          temperature: 0.1, // Low temperature for consistent parsing
          topP: 0.95,
          topK: 20,
          maxOutputTokens: 1024,
        }
      });

      const prompt = `
Analyze the following job description and extract structured information. Return JSON only:

Job Description:
"${args.jobDescription}"

Extract the following information and return ONLY valid JSON:
{
  "jobTitle": "Extracted job title (e.g., 'React Developer', 'Senior Frontend Developer')",
  "department": "Most likely department (Engineering, Marketing, Sales, HR, Finance, Operations, Design, Product, Customer Success)",
  "location": "Location mentioned or 'Remote' if not specified",
  "jobType": "Employment type (full-time, part-time, contract, internship) or 'full-time' if not specified",
  "experienceLevel": "Required years of experience as number or 0 if not specified",
  "requiredSkills": [
    "List of technical skills mentioned",
    "Include programming languages, frameworks, tools"
  ],
  "requirements": [
    "Key requirements and qualifications mentioned",
    "Education, experience, certifications"
  ],
  "responsibilities": [
    "Main job responsibilities mentioned",
    "Daily tasks and duties"
  ],
  "salaryRange": "Salary mentioned or empty string if not specified",
  "benefits": [
    "Benefits mentioned if any"
  ],
  "companyInfo": "Any company information mentioned or empty string",
  "isRemote": true/false based on if remote work is mentioned
}

Instructions:
- Extract the most specific job title mentioned (look for roles like "React Developer", "Senior Frontend Developer", etc.)
- For department, use best judgment based on the role (React Developer = Engineering)
- Include ALL technical skills, tools, and technologies mentioned
- Be precise and extract only what's actually mentioned in the text
- If information is not mentioned, use appropriate defaults or empty values
`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      // Parse response
      let jsonText = text.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const parsedData = JSON.parse(jsonText);

      // Validate and clean the extracted data
      const cleanedData = {
        jobTitle: parsedData.jobTitle || 'Untitled Position',
        department: parsedData.department || 'Engineering',
        location: parsedData.location || 'Not specified',
        jobType: parsedData.jobType || 'full-time',
        experienceLevel: Math.max(0, Math.min(20, parseInt(parsedData.experienceLevel) || 0)),
        requiredSkills: Array.isArray(parsedData.requiredSkills) ? 
          parsedData.requiredSkills.slice(0, 15) : [],
        requirements: Array.isArray(parsedData.requirements) ? 
          parsedData.requirements.slice(0, 10) : [],
        responsibilities: Array.isArray(parsedData.responsibilities) ? 
          parsedData.responsibilities.slice(0, 8) : [],
        salaryRange: parsedData.salaryRange || '',
        benefits: Array.isArray(parsedData.benefits) ? 
          parsedData.benefits.slice(0, 5) : [],
        companyInfo: parsedData.companyInfo || '',
        isRemote: Boolean(parsedData.isRemote),
      };

      return JSON.stringify({
        success: true,
        data: cleanedData,
      }, null, 2);

    } catch (error) {
      console.error("Error parsing job description:", error);
      
      if (error instanceof SyntaxError) {
        return JSON.stringify({
          success: false,
          error: "Failed to parse AI response. Please try again.",
        });
      }
      
      return JSON.stringify({
        success: false,
        error: "Failed to parse job description",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
}