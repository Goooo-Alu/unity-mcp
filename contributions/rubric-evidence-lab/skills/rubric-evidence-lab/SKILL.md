---
name: rubric-evidence-lab
description: Audit a synthetic training simulation rubric using evidence-bound attempt replay, first committed assessment freeze, and report reconciliation.
---

# Rubric Evidence Lab: portable assessment-integrity rules

Scope: hypothetical training software; not real student data, regulatory advice, or electrical/physical safety guidance. These rules express the reference implementation's explicit policy, not a universal education standard.

## Attempt boundary
Query phrase: rubric evidence attempt boundary. An assessment is eligible only if its attempt ID equals the current attempt and its rubric version equals the pinned version. An operation initiated under an older attempt or older rubric cannot score in a new attempt. Capture the IDs when the operation begins, not when its delayed callback arrives.

## First committed grade
Query phrase: first committed grade freeze. For each step, commit at most one accepted assessment. A completed failing assessment scores zero and remains committed. A demonstration or later retry must not overwrite it. A missing verdict is not a completed assessment and remains pending. The distinction allows a truthful report rather than converting absent data to failure.

## Prerequisites and evidence identity
Query phrase: assessment prerequisite evidence identity. Reject unknown steps. A step may commit only after its declared prerequisites have committed, even if a prior step scored zero. Rejected premature events do not automatically become accepted when prerequisites later change. Evidence IDs are non-empty and one accepted ID cannot earn points in two steps within an attempt.

## Read-only report reconciliation
Query phrase: rubric report reconciliation. Compute the total exclusively from committed grades, and maximum exclusively from the versioned rubric. Show the missing step list separately from explicit failing grades. Recompute reports from the same ordered events; never award points from a UI completion animation or report-generation callback. If the result differs on replay of identical input, investigate ordering/state before publication.

## Boundary of integrity checks
This pack describes policy and synthetic examples. A cryptographically verified Knolo receipt would establish retrieval integrity against a particular image and configuration; it would not establish that real observations occurred, that the rubric is pedagogically correct, or that any external assessment was fair. Evidence integrity and real-world truth are distinct.
