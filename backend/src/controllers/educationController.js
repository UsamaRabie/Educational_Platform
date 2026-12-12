import { EducationalStage } from '../models/EducationalStage.js';
import { Grade } from '../models/Grade.js';
import { Course } from '../models/Course.js';
import { logAudit } from '../services/auditService.js';

// Fields an admin is allowed to change on each resource; anything else in the
// request body is ignored instead of being written straight onto the document.
const STAGE_FIELDS = ['name', 'code', 'order', 'description', 'isActive'];
const GRADE_FIELDS = ['stageId', 'name', 'order', 'isActive'];
const COURSE_FIELDS = ['stageId', 'gradeId', 'name', 'code', 'icon', 'description', 'isActive'];

const pickFields = (body, allowed) => {
  const picked = {};
  allowed.forEach((field) => {
    if (body[field] !== undefined) picked[field] = body[field];
  });
  return picked;
};

// --- STAGES ---
export const getStages = async (req, res, next) => {
  try {
    const { activeOnly } = req.query;
    const filter = activeOnly === 'true' ? { isActive: true } : {};
    const stages = await EducationalStage.find(filter).sort({ order: 1 });
    res.status(200).json({ success: true, count: stages.length, data: stages });
  } catch (error) {
    next(error);
  }
};

export const createStage = async (req, res, next) => {
  try {
    const { name, code, order, description, isActive } = req.body;
    const stage = await EducationalStage.create({ name, code, order, description, isActive });

    await logAudit({
      actorId: req.user._id,
      action: 'CREATE_EDUCATIONAL_STAGE',
      targetType: 'EducationalStage',
      targetId: stage._id,
      details: { name, code },
      req,
    });

    res.status(201).json({ success: true, data: stage });
  } catch (error) {
    next(error);
  }
};

export const updateStage = async (req, res, next) => {
  try {
    const updates = pickFields(req.body, STAGE_FIELDS);
    const stage = await EducationalStage.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!stage) {
      return res.status(404).json({ success: false, message: 'Educational stage not found' });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'UPDATE_EDUCATIONAL_STAGE',
      targetType: 'EducationalStage',
      targetId: stage._id,
      details: updates,
      req,
    });

    res.status(200).json({ success: true, data: stage });
  } catch (error) {
    next(error);
  }
};

export const deleteStage = async (req, res, next) => {
  try {
    const stage = await EducationalStage.findByIdAndDelete(req.params.id);
    if (!stage) {
      return res.status(404).json({ success: false, message: 'Educational stage not found' });
    }

    // Cascade delete or soft check can be added
    await Grade.deleteMany({ stageId: stage._id });
    await Course.deleteMany({ stageId: stage._id });

    await logAudit({
      actorId: req.user._id,
      action: 'DELETE_EDUCATIONAL_STAGE',
      targetType: 'EducationalStage',
      targetId: req.params.id,
      details: { name: stage.name },
      req,
    });

    res.status(200).json({ success: true, message: 'Stage and associated grades/courses deleted' });
  } catch (error) {
    next(error);
  }
};

// --- GRADES ---
export const getGrades = async (req, res, next) => {
  try {
    const { stageId, activeOnly } = req.query;
    const filter = {};
    if (stageId) filter.stageId = stageId;
    if (activeOnly === 'true') filter.isActive = true;

    const grades = await Grade.find(filter).populate('stageId').sort({ order: 1 });
    res.status(200).json({ success: true, count: grades.length, data: grades });
  } catch (error) {
    next(error);
  }
};

export const createGrade = async (req, res, next) => {
  try {
    const { stageId, name, order, isActive } = req.body;
    const grade = await Grade.create({ stageId, name, order, isActive });

    await logAudit({
      actorId: req.user._id,
      action: 'CREATE_GRADE',
      targetType: 'Grade',
      targetId: grade._id,
      details: { name, stageId },
      req,
    });

    res.status(201).json({ success: true, data: grade });
  } catch (error) {
    next(error);
  }
};

export const updateGrade = async (req, res, next) => {
  try {
    const updates = pickFields(req.body, GRADE_FIELDS);
    const grade = await Grade.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('stageId');
    if (!grade) {
      return res.status(404).json({ success: false, message: 'Grade not found' });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'UPDATE_GRADE',
      targetType: 'Grade',
      targetId: grade._id,
      details: updates,
      req,
    });

    res.status(200).json({ success: true, data: grade });
  } catch (error) {
    next(error);
  }
};

export const deleteGrade = async (req, res, next) => {
  try {
    const grade = await Grade.findByIdAndDelete(req.params.id);
    if (!grade) {
      return res.status(404).json({ success: false, message: 'Grade not found' });
    }
    await Course.deleteMany({ gradeId: grade._id });

    res.status(200).json({ success: true, message: 'Grade and associated courses deleted' });
  } catch (error) {
    next(error);
  }
};

// --- COURSES ---
export const getCourses = async (req, res, next) => {
  try {
    const { stageId, gradeId, activeOnly } = req.query;
    const filter = {};
    if (stageId) filter.stageId = stageId;
    if (gradeId) filter.gradeId = gradeId;
    if (activeOnly === 'true') filter.isActive = true;

    const courses = await Course.find(filter).populate('stageId').populate('gradeId');
    res.status(200).json({ success: true, count: courses.length, data: courses });
  } catch (error) {
    next(error);
  }
};

export const createCourse = async (req, res, next) => {
  try {
    const { stageId, gradeId, name, code, icon, description, isActive } = req.body;
    const course = await Course.create({ stageId, gradeId, name, code, icon, description, isActive });

    await logAudit({
      actorId: req.user._id,
      action: 'CREATE_COURSE',
      targetType: 'Course',
      targetId: course._id,
      details: { name, stageId },
      req,
    });

    res.status(201).json({ success: true, data: course });
  } catch (error) {
    next(error);
  }
};

export const updateCourse = async (req, res, next) => {
  try {
    const updates = pickFields(req.body, COURSE_FIELDS);
    const course = await Course.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('stageId').populate('gradeId');
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    await logAudit({
      actorId: req.user._id,
      action: 'UPDATE_COURSE',
      targetType: 'Course',
      targetId: course._id,
      details: updates,
      req,
    });

    res.status(200).json({ success: true, data: course });
  } catch (error) {
    next(error);
  }
};

export const deleteCourse = async (req, res, next) => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    res.status(200).json({ success: true, message: 'Course deleted' });
  } catch (error) {
    next(error);
  }
};
