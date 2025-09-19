import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { executeQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get VR onboarding progress for the user
    const result = await executeQuery(
      `SELECT
        vop.id,
        vop.module_id as "moduleId",
        vop.stop_id as "stopId",
        vop.completed,
        vop.completed_at as "completedAt",
        vop.assessment_score as "assessmentScore",
        vop.created_at as "createdAt"
      FROM vr_onboarding_progress vop
      WHERE vop.user_id = $1 AND vop.tenant_id = $2
      ORDER BY vop.created_at DESC`,
      [user.id, user.tenantId]
    );

    // Calculate overall progress
    const totalModules = 3; // As defined in the component
    const completedModules = result.rows.filter(row => row.completed).length;
    const currentModule = Math.min(completedModules, totalModules - 1);
    const currentStop = 0; // Would need more logic to determine exact stop

    const progress = {
      currentModule,
      currentStop,
      progress: (completedModules / totalModules) * 100,
      isVRActive: false,
      completedModules: result.rows.filter(row => row.completed).map(row => row.moduleId),
      assessmentScores: result.rows.reduce((acc: any, row) => {
        if (row.assessmentScore !== null) {
          acc[row.moduleId] = row.assessmentScore;
        }
        return acc;
      }, {})
    };

    return NextResponse.json({
      success: true,
      progress,
      progressHistory: result.rows
    });

  } catch (error) {
    console.error("Error fetching VR onboarding progress:", error);
    return NextResponse.json(
      { error: "Failed to fetch VR onboarding progress" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.tenantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { moduleId, stopId, completed, completedAt, assessmentScore } = await request.json();

    if (!moduleId || !stopId) {
      return NextResponse.json(
        { error: "Module ID and Stop ID are required" },
        { status: 400 }
      );
    }

    const progressId = `vr_progress_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    // Insert or update progress record
    const result = await executeQuery(
      `INSERT INTO vr_onboarding_progress (
        id, user_id, tenant_id, module_id, stop_id,
        completed, completed_at, assessment_score, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      ON CONFLICT (user_id, module_id, stop_id)
      DO UPDATE SET
        completed = EXCLUDED.completed,
        completed_at = EXCLUDED.completed_at,
        assessment_score = EXCLUDED.assessment_score,
        updated_at = NOW()
      RETURNING *`,
      [
        progressId,
        user.id,
        user.tenantId,
        moduleId,
        stopId,
        completed || false,
        completedAt || new Date().toISOString(),
        assessmentScore || null
      ]
    );

    return NextResponse.json({
      success: true,
      progress: result.rows[0]
    });

  } catch (error) {
    console.error("Error saving VR onboarding progress:", error);
    return NextResponse.json(
      { error: "Failed to save VR onboarding progress" },
      { status: 500 }
    );
  }
}