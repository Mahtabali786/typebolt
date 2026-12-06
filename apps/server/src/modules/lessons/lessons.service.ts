import type { CourseDetail, CoursesQuery, CourseSummary } from "@typinglab/shared";

import { HttpError } from "../../utils/http-error.js";
import { lessonsRepository, type CourseWithCount } from "./lessons.repository.js";

function toCourseSummary(course: CourseWithCount): CourseSummary {
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    description: course.description,
    category: course.category,
    level: course.level,
    languageCode: course.languageCode,
    lessonCount: course._count.lessons,
  };
}

export async function listCourses(query: CoursesQuery): Promise<CourseSummary[]> {
  const courses = await lessonsRepository.listPublishedCourses(query);
  return courses.map(toCourseSummary);
}

export async function getCourse(slug: string): Promise<CourseDetail> {
  const course = await lessonsRepository.findPublishedCourseBySlug(slug);
  if (!course) throw HttpError.notFound("Course");
  return { ...toCourseSummary(course), lessons: course.lessons };
}
