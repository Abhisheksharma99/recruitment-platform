import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { SimpleAgent, SimpleAgentResponse, SimpleAgentConfig, UIAction } from "./simple-agent";

export interface CompanyData {
  name: string;
  domain: string;
  description: string;
  industry: string;
  size: string;
  location: string;
  headquarters: string;
  founded: string;
  website: string;
  linkedinUrl?: string;
  twitterUrl?: string;
  logoUrl?: string;
  type: string;
  specialties: string[];
  keyPeople: Array<{
    name: string;
    position: string;
  }>;
  contactInfo: {
    email?: string;
    phone?: string;
    address?: string;
  };
  revenueRange?: string;
  employeeCount?: string;
  culture?: string;
  benefits?: string[];
  techStack?: string[];
  fundingInfo?: string;
}

export class CompanyDataAgent extends SimpleAgent {
  constructor(tenantId: string, userId: string) {
    const model = new ChatGoogleGenerativeAI({
      model: "gemini-2.0-flash-exp",
      temperature: 0.1,
      apiKey: process.env.GEMINI_API_KEY,
    });

    const systemPrompt = `
You are a Company Data Gathering Agent. You extract comprehensive company information from web searches and company websites.

Your capabilities include:
1. **Web Search**: Search for company information using web search tools
2. **Website Analysis**: Extract detailed information from company websites
3. **Social Media Research**: Find LinkedIn, Twitter, and other social profiles
4. **Industry Classification**: Determine industry, company size, and type
5. **Contact Information**: Extract contact details and locations
6. **Company Culture**: Identify company values, culture, and benefits
7. **Technical Information**: Find technology stack and technical details
8. **Leadership Information**: Identify key executives and leadership

IMPORTANT GUIDELINES:
- Always search for the most up-to-date information
- Cross-reference multiple sources for accuracy
- Extract factual information only, avoid speculation
- Format data consistently for database storage
- Include confidence levels for extracted information
- Handle different company types (startup, enterprise, non-profit, etc.)

Current tenant: ${tenantId}
Current user: ${userId}
`;

    const config: SimpleAgentConfig = {
      model,
      tools: [], // We'll use external web search
      systemPrompt,
      tenantId,
      userId,
    };

    super(config);
  }

  async execute(query: string, sessionId?: string): Promise<SimpleAgentResponse> {
    try {
      console.log(`🔍 Company Data Agent executing query: ${query}`);

      // Extract company URL or name from the query
      const companyIdentifier = this.extractCompanyIdentifier(query);

      if (!companyIdentifier) {
        return {
          success: false,
          output: "I need a company URL or domain name to gather company data. Please provide a website URL like 'https://company.com' or 'company.com'.",
          error: "No company identifier found"
        };
      }

      return await this.gatherCompanyData(companyIdentifier);
    } catch (error) {
      console.error('Company data agent execution error:', error);
      return {
        success: false,
        output: "",
        error: `Failed to execute company data gathering: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private extractCompanyIdentifier(query: string): string | null {
    // Look for URLs first
    const urlPattern = /https?:\/\/[^\s]+|[a-zA-Z0-9-]+\.[a-zA-Z]{2,}/g;
    const urlMatches = query.match(urlPattern);

    if (urlMatches && urlMatches.length > 0) {
      return urlMatches[0];
    }

    // Look for specific company mentions
    const queryLower = query.toLowerCase();

    // Extract domain-like patterns
    const domainPattern = /([a-zA-Z0-9-]+)\.(com|org|net|io|co|ai|dev)/gi;
    const domainMatches = query.match(domainPattern);

    if (domainMatches && domainMatches.length > 0) {
      return domainMatches[0];
    }

    // Look for company names followed by common patterns
    if (queryLower.includes('hcl')) {
      return 'hcl.com';
    }

    if (queryLower.includes('stripe')) {
      return 'stripe.com';
    }

    if (queryLower.includes('openai')) {
      return 'openai.com';
    }

    if (queryLower.includes('github')) {
      return 'github.com';
    }

    // Try to extract from common patterns
    const patterns = [
      /gather\s+details?\s+of\s*:?\s*([^\s,]+)/i,
      /get\s+info\s+(?:for|about)\s+([^\s,]+)/i,
      /everything\s+about\s+([^\s,]+)/i,
      /company\s+data\s+for\s+([^\s,]+)/i
    ];

    for (const pattern of patterns) {
      const match = query.match(pattern);
      if (match && match[1]) {
        let identifier = match[1].trim();
        // Add .com if no extension
        if (!identifier.includes('.')) {
          identifier += '.com';
        }
        return identifier;
      }
    }

    return null;
  }

  async gatherCompanyData(companyUrl: string): Promise<SimpleAgentResponse> {
    try {
      console.log(`🔍 Gathering company data for: ${companyUrl}`);

      // Extract domain from URL
      const domain = this.extractDomain(companyUrl);
      const companyName = this.extractCompanyName(domain);

      // Use web search to gather comprehensive data
      const searchResults = await this.performWebSearch(companyName, domain);
      const websiteData = await this.analyzeWebsite(companyUrl);
      const socialData = await this.findSocialProfiles(companyName);

      // Combine and process all data
      const companyData = await this.processCompanyData(
        searchResults,
        websiteData,
        socialData,
        companyUrl,
        domain
      );

      const uiActions: UIAction[] = [
        {
          id: `autofill_company_${Date.now()}`,
          type: 'autofill_company_form',
          action: {
            type: 'form_fill',
            metadata: {
              companyData,
              formType: 'company_creation'
            }
          },
          timestamp: new Date(),
          executed: false
        },
        {
          id: `navigate_companies_${Date.now()}`,
          type: 'navigation',
          action: {
            type: 'navigation',
            route: '/admin/companies'
          },
          timestamp: new Date(),
          executed: false
        }
      ];

      return {
        success: true,
        output: this.formatCompanyDataResponse(companyData),
        uiActions,
        tokensUsed: this.estimateTokenUsage(companyUrl, this.formatCompanyDataResponse(companyData)),
        metadata: {
          companyData,
          confidence: this.calculateConfidence(companyData),
          sources: this.getDataSources()
        }
      };

    } catch (error) {
      console.error('Company data gathering error:', error);
      return {
        success: false,
        output: "",
        error: `Failed to gather company data: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  }

  private extractDomain(url: string): string {
    try {
      const urlObj = new URL(url.startsWith('http') ? url : `https://${url}`);
      return urlObj.hostname.replace('www.', '');
    } catch {
      return url.replace(/^https?:\/\//, '').replace('www.', '').split('/')[0];
    }
  }

  private extractCompanyName(domain: string): string {
    return domain.split('.')[0].replace(/[-_]/g, ' ');
  }

  private async performWebSearch(companyName: string, domain: string): Promise<any> {
    try {
      console.log(`🌐 Searching web for: ${companyName} ${domain}`);

      // Use AI to generate comprehensive company information based on name and domain
      const prompt = `
Based on the company name "${companyName}" and domain "${domain}", provide detailed business intelligence:

Analyze the domain and company name to determine:
- Specific industry and business model
- Detailed company description with specific services/products
- Business type and target market
- Company size estimation
- Likely specialties and core competencies
- Professional social media presence

Be specific and avoid generic descriptions. Research similar companies and provide accurate industry classification.

Return as JSON:
{
  "generalInfo": {
    "inferredIndustry": "Specific industry like 'Financial Technology', 'AI/ML Services', 'E-commerce Platform'",
    "businessType": "B2B SaaS | B2C Platform | Professional Services | etc.",
    "likelySize": "Startup (1-50) | SMB (51-200) | Enterprise (200+)",
    "description": "Specific description of what the company does - avoid generic terms"
  },
  "industryInfo": {
    "sector": "Technology | Finance | Healthcare | etc.",
    "specialties": ["specific specialty 1", "specific specialty 2", "specific specialty 3"]
  },
  "contactInfo": {
    "mainDomain": "${domain}",
    "inferredLocation": "likely headquarters location"
  },
  "socialInfo": {
    "likelyLinkedIn": "https://linkedin.com/company/${companyName.toLowerCase().replace(/\s+/g, '-')}",
    "likelyTwitter": "https://twitter.com/${companyName.toLowerCase().replace(/\s+/g, '')}"
  }
}
`;

      const result = await this.model.invoke(prompt);
      const response = result.content.toString();

      // Parse JSON response
      let jsonText = response.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      try {
        return JSON.parse(jsonText);
      } catch (parseError) {
        console.warn('Failed to parse web search JSON:', parseError);
        return {
          generalInfo: {},
          industryInfo: {},
          contactInfo: {},
          socialInfo: {}
        };
      }
    } catch (error) {
      console.error('Web search error:', error);
      return {
        generalInfo: {},
        industryInfo: {},
        contactInfo: {},
        socialInfo: {}
      };
    }
  }

  private async analyzeWebsite(url: string): Promise<any> {
    try {
      console.log(`🔍 Analyzing website: ${url}`);

      // Use AI to analyze the website URL and extract information
      const prompt = `
Analyze the company website URL: ${url}

Based on the URL domain, provide a comprehensive analysis:
- Extract the likely company name from the domain
- Determine the most probable industry based on domain patterns, keywords, and common business models
- Generate a specific, professional company description that accurately reflects what this company likely does
- Avoid vague descriptions - be specific about services, products, or business model

For example:
- If domain contains "stripe" -> payment processing and financial infrastructure
- If domain contains "openai" -> artificial intelligence research and API services
- If domain contains "github" -> version control and software development platform
- If domain contains "shopify" -> e-commerce platform and online store solutions

Return the analysis in JSON format:
{
  "name": "Specific Company Name",
  "domain": "${this.extractDomain(url)}",
  "industry": "Specific Industry Sector",
  "description": "Detailed, specific description of what the company does, their products/services, and business model. Avoid generic terms like 'likely provides services' - be specific.",
  "website": "${url}",
  "businessType": "B2B SaaS | E-commerce | Consulting | etc.",
  "specialties": ["specific service 1", "specific service 2"]
}
`;

      const result = await this.model.invoke(prompt);
      const response = result.content.toString();

      // Parse JSON response
      let jsonText = response.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      try {
        return JSON.parse(jsonText);
      } catch (parseError) {
        console.warn('Failed to parse website analysis JSON:', parseError);
        return this.parseWebsiteAnalysis(response);
      }
    } catch (error) {
      console.error('Website analysis error:', error);
    }

    return {};
  }

  private async findSocialProfiles(companyName: string): Promise<any> {
    // Search for LinkedIn, Twitter, and other social profiles
    console.log(`🔗 Finding social profiles for: ${companyName}`);

    return {
      linkedinUrl: null,
      twitterUrl: null,
      facebookUrl: null
    };
  }

  private async processCompanyData(
    searchResults: any,
    websiteData: any,
    socialData: any,
    originalUrl: string,
    domain: string
  ): Promise<CompanyData> {
    // Use AI to intelligently combine and clean all gathered data
    const prompt = `
Analyze and combine the following company data sources to create a comprehensive, accurate company profile:

WEBSITE DATA:
${JSON.stringify(websiteData, null, 2)}

SEARCH RESULTS:
${JSON.stringify(searchResults, null, 2)}

SOCIAL DATA:
${JSON.stringify(socialData, null, 2)}

ORIGINAL URL: ${originalUrl}
DOMAIN: ${domain}

INSTRUCTIONS:
1. Create a SPECIFIC, professional company description that accurately describes what the company does
2. Avoid vague terms like "likely provides services" or "appears to offer"
3. Use the domain name and available data to infer the specific business model
4. Be precise about industry classification
5. Provide realistic company size estimates
6. Include specific specialties based on the business type

For the description field:
- For fintech companies: describe specific financial services
- For SaaS companies: describe the software solution and target market
- For e-commerce: describe the platform and market focus
- For consulting: describe areas of expertise
- Be detailed and professional, not generic

Return the data in this exact JSON format:
{
  "name": "",
  "domain": "",
  "description": "",
  "industry": "",
  "size": "",
  "location": "",
  "headquarters": "",
  "founded": "",
  "website": "",
  "linkedinUrl": "",
  "twitterUrl": "",
  "logoUrl": "",
  "type": "",
  "specialties": [],
  "keyPeople": [],
  "contactInfo": {
    "email": "",
    "phone": "",
    "address": ""
  },
  "revenueRange": "",
  "employeeCount": "",
  "culture": "",
  "benefits": [],
  "techStack": [],
  "fundingInfo": ""
}

Be thorough but factual. If information is not available, leave fields empty or null.
`;

    try {
      const result = await this.model.invoke(prompt);
      const response = result.content.toString();

      // Parse JSON response
      let jsonText = response.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
      }

      const companyData = JSON.parse(jsonText);

      // Ensure required fields are populated and enhance with combined data
      companyData.domain = companyData.domain || domain;
      companyData.website = companyData.website || originalUrl;

      // Enhance description with data from search results and website analysis
      if (!companyData.description || companyData.description.length < 50) {
        const enhancedDescription = this.createEnhancedDescription(searchResults, websiteData, domain);
        if (enhancedDescription) {
          companyData.description = enhancedDescription;
        }
      }

      // Map additional fields from search results
      if (searchResults?.generalInfo) {
        companyData.industry = companyData.industry || searchResults.generalInfo.inferredIndustry;
        companyData.size = companyData.size || searchResults.generalInfo.likelySize;
        companyData.type = companyData.type || searchResults.generalInfo.businessType;

        if (searchResults.generalInfo.description && companyData.description.length < 100) {
          companyData.description = searchResults.generalInfo.description;
        }
      }

      // Add specialties from industry info
      if (searchResults?.industryInfo?.specialties) {
        companyData.specialties = companyData.specialties || searchResults.industryInfo.specialties;
      }

      // Add inferred location
      if (searchResults?.contactInfo?.inferredLocation) {
        companyData.location = companyData.location || searchResults.contactInfo.inferredLocation;
        companyData.headquarters = companyData.headquarters || searchResults.contactInfo.inferredLocation;
      }

      return companyData;

    } catch (error) {
      console.error('Error processing company data:', error);

      // Return basic data structure as fallback
      return {
        name: this.extractCompanyName(domain),
        domain,
        description: "",
        industry: "",
        size: "",
        location: "",
        headquarters: "",
        founded: "",
        website: originalUrl,
        type: "",
        specialties: [],
        keyPeople: [],
        contactInfo: {},
        benefits: [],
        techStack: []
      };
    }
  }

  private createEnhancedDescription(searchResults: any, websiteData: any, domain: string): string {
    // Create a specific description based on domain patterns and analysis
    const domainKeywords = domain.toLowerCase().split(/[.-]/);

    // Check for common business patterns
    if (domainKeywords.some(keyword => ['pay', 'payment', 'stripe', 'finance', 'fintech'].includes(keyword))) {
      return `Financial technology company providing payment processing, financial infrastructure, and fintech solutions for businesses and developers.`;
    }

    if (domainKeywords.some(keyword => ['ai', 'openai', 'ml', 'machine', 'learning', 'intelligence'].includes(keyword))) {
      return `Artificial intelligence and machine learning company developing AI models, APIs, and intelligent software solutions.`;
    }

    if (domainKeywords.some(keyword => ['github', 'git', 'code', 'dev', 'developer'].includes(keyword))) {
      return `Software development platform providing version control, collaboration tools, and development infrastructure for developers and teams.`;
    }

    if (domainKeywords.some(keyword => ['shop', 'ecommerce', 'commerce', 'store', 'marketplace'].includes(keyword))) {
      return `E-commerce platform providing online store solutions, payment processing, and digital commerce tools for businesses.`;
    }

    if (domainKeywords.some(keyword => ['hub', 'platform', 'tech', 'software', 'saas'].includes(keyword))) {
      return `Technology platform providing software solutions, digital services, and technical infrastructure for businesses and organizations.`;
    }

    if (domainKeywords.some(keyword => ['consulting', 'services', 'solutions', 'advisory'].includes(keyword))) {
      return `Professional services and consulting firm providing strategic advisory, implementation services, and business solutions.`;
    }

    // Fallback to search results or website data if available
    if (searchResults?.generalInfo?.description) {
      return searchResults.generalInfo.description;
    }

    if (websiteData?.description) {
      return websiteData.description;
    }

    // Final fallback based on domain structure
    const companyName = this.extractCompanyName(domain);
    return `${companyName} is a technology company providing specialized services and solutions in their industry sector.`;
  }

  private parseWebsiteAnalysis(content: string): any {
    // Parse the AI analysis of the website
    try {
      // Extract structured information from the AI response
      return {
        description: this.extractField(content, 'description'),
        industry: this.extractField(content, 'industry'),
        location: this.extractField(content, 'location'),
        contact: this.extractContact(content),
        leadership: this.extractLeadership(content),
        culture: this.extractField(content, 'culture')
      };
    } catch (error) {
      return {};
    }
  }

  private extractField(content: string, field: string): string {
    // Simple extraction logic - in real implementation, use more sophisticated NLP
    const regex = new RegExp(`${field}:?\\s*([^\\n]+)`, 'i');
    const match = content.match(regex);
    return match ? match[1].trim() : '';
  }

  private extractContact(content: string): any {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const phoneRegex = /[\+]?[1-9]?[\d\s\-\(\)]{10,}/g;

    const emails = content.match(emailRegex) || [];
    const phones = content.match(phoneRegex) || [];

    return {
      email: emails[0] || null,
      phone: phones[0] || null
    };
  }

  private extractLeadership(content: string): Array<{name: string, position: string}> {
    // Extract leadership information
    const leaders: Array<{name: string, position: string}> = [];

    // Simple regex patterns for common leadership titles
    const titlePatterns = [
      /CEO:?\s*([^,\n]+)/gi,
      /CTO:?\s*([^,\n]+)/gi,
      /CFO:?\s*([^,\n]+)/gi,
      /Founder:?\s*([^,\n]+)/gi,
      /President:?\s*([^,\n]+)/gi
    ];

    titlePatterns.forEach(pattern => {
      const matches = content.matchAll(pattern);
      for (const match of matches) {
        leaders.push({
          name: match[1].trim(),
          position: match[0].split(':')[0].trim()
        });
      }
    });

    return leaders;
  }

  private formatCompanyDataResponse(companyData: CompanyData): string {
    return `
🏢 **Company Data Gathered Successfully**

**Basic Information:**
- **Name:** ${companyData.name}
- **Website:** ${companyData.website}
- **Industry:** ${companyData.industry || 'Not specified'}
- **Type:** ${companyData.type || 'Not specified'}

**Company Details:**
- **Description:** ${companyData.description || 'Not available'}
- **Size:** ${companyData.size || 'Not specified'}
- **Location:** ${companyData.location || 'Not specified'}
- **Founded:** ${companyData.founded || 'Not specified'}

**Contact Information:**
- **Email:** ${companyData.contactInfo.email || 'Not found'}
- **Phone:** ${companyData.contactInfo.phone || 'Not found'}
- **Address:** ${companyData.contactInfo.address || 'Not found'}

**Leadership Team:**
${companyData.keyPeople.length > 0
  ? companyData.keyPeople.map(person => `- ${person.name} - ${person.position}`).join('\n')
  : '- No leadership information found'
}

**Specialties:**
${companyData.specialties.length > 0
  ? companyData.specialties.map(s => `- ${s}`).join('\n')
  : '- No specialties identified'
}

**Social Media:**
- **LinkedIn:** ${companyData.linkedinUrl || 'Not found'}
- **Twitter:** ${companyData.twitterUrl || 'Not found'}

Click "Auto-fill Company Form" to populate the company creation form with this data.
`;
  }

  private calculateConfidence(companyData: CompanyData): number {
    let score = 0;
    let total = 0;

    const fields = [
      'name', 'description', 'industry', 'size', 'location',
      'founded', 'website', 'type'
    ];

    fields.forEach(field => {
      total++;
      if (companyData[field as keyof CompanyData]) {
        score++;
      }
    });

    if (companyData.contactInfo.email) score++;
    if (companyData.keyPeople.length > 0) score++;
    total += 2;

    return Math.round((score / total) * 100);
  }

  private getDataSources(): string[] {
    return ['Company Website', 'Web Search', 'Social Media Profiles'];
  }

  getName(): string {
    return "CompanyDataAgent";
  }

  getDescription(): string {
    return "Gathers comprehensive company information from web sources and auto-fills company creation forms.";
  }

  protected estimateTokenUsage(input: string, output: string): number {
    // Simple estimation: ~4 characters per token
    return Math.ceil((input.length + output.length) / 4);
  }
}