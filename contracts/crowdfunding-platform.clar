;; crowdfunding-platform.clar
;; Crowdfunding Platform for Refugee Aid Projects
;; Manages project creation, funding, milestone approvals, and refunds with transparency.

;; Constants
(define-constant ERR-UNAUTHORIZED u100)
(define-constant ERR-INVALID-PROJECT u101)
(define-constant ERR-INVALID-AMOUNT u102)
(define-constant ERR-INVALID-DEADLINE u103)
(define-constant ERR-INVALID-DESCRIPTION u104)
(define-constant ERR-PROJECT-EXISTS u105)
(define-constant ERR-NOT-FUNDED u106)
(define-constant ERR-ALREADY-FUNDED u107)
(define-constant ERR-DEADLINE-PASSED u108)
(define-constant ERR-INVALID-MILESTONE u109)
(define-constant ERR-ALREADY-APPROVED u110)
(define-constant ERR-INSUFFICIENT-APPROVALS u111)
(define-constant MAX-DESCRIPTION-LEN u500)
(define-constant MAX-TITLE-LEN u100)
(define-constant MAX-MILESTONE-LEN u200)
(define-constant REQUIRED-APPROVALS u2)
(define-constant ADMIN tx-sender)

;; Data Variables
(define-data-var total-projects uint u0)
(define-data-var total-funded uint u0)
(define-data-var admin principal tx-sender)

;; Data Maps
(define-map projects
  { project-id: (string-ascii 50) }
  {
    creator: principal,
    title: (string-utf8 100),
    description: (string-utf8 500),
    funding-goal: uint,
    amount-raised: uint,
    deadline: uint,
    status: (string-ascii 20), ;; "active", "funded", "failed", "completed"
    created-at: uint,
    last-updated: uint
  }
)

(define-map contributions
  { project-id: (string-ascii 50), contributor: principal }
  { amount: uint, timestamp: uint }
)

(define-map milestones
  { project-id: (string-ascii 50), milestone-id: uint }
  {
    description: (string-utf8 200),
    funds-to-release: uint,
    status: (string-ascii 20), ;; "pending", "approved", "released"
    approvals: (list 5 principal),
    approval-count: uint,
    submitted-at: uint
  }
)

(define-map milestone-counters
  { project-id: (string-ascii 50) }
  { count: uint }
)

(define-map verifiers
  { verifier: principal }
  { role: (string-ascii 20), active: bool }
)

;; Private Functions
(define-private (is-admin (caller principal))
  (is-eq caller (var-get admin))
)

(define-private (validate-project-id (id (string-ascii 50)))
  (> (len id) u0)
)

(define-private (validate-description (description (string-utf8 500)))
  (and (> (len description) u0) (<= (len description) MAX-DESCRIPTION-LEN))
)

(define-private (validate-title (title (string-utf8 100)))
  (and (> (len title) u0) (<= (len title) MAX-TITLE-LEN))
)

(define-private (validate-deadline (deadline uint))
  (> deadline block-height)
)

(define-private (is-verifier (verifier principal))
  (match (map-get? verifiers {verifier: verifier})
    entry (get active entry)
    false
  )
)

;; Public Functions
(define-public (set-admin (new-admin principal))
  (if (is-admin tx-sender)
    (begin
      (var-set admin new-admin)
      (ok true)
    )
    (err ERR-UNAUTHORIZED)
  )
)

(define-public (add-verifier (verifier principal) (role (string-ascii 20)))
  (if (is-admin tx-sender)
    (begin
      (map-set verifiers {verifier: verifier} {role: role, active: true})
      (ok true)
    )
    (err ERR-UNAUTHORIZED)
  )
)

(define-public (remove-verifier (verifier principal))
  (if (is-admin tx-sender)
    (begin
      (map-set verifiers {verifier: verifier} {role: "", active: false})
      (ok true)
    )
    (err ERR-UNAUTHORIZED)
  )
)

(define-public (create-project (id (string-ascii 50)) (title (string-utf8 100)) (description (string-utf8 500)) (funding-goal uint) (deadline uint))
  (if (is-some (map-get? projects {project-id: id}))
    (err ERR-PROJECT-EXISTS)
    (if (not (validate-project-id id))
      (err ERR-INVALID-PROJECT)
      (if (not (validate-title title))
        (err ERR-INVALID-TITLE)
        (if (not (validate-description description))
          (err ERR-INVALID-DESCRIPTION)
          (if (<= funding-goal u0)
            (err ERR-INVALID-AMOUNT)
            (if (not (validate-deadline deadline))
              (err ERR-INVALID-DEADLINE)
              (begin
                (map-set projects
                  {project-id: id}
                  {
                    creator: tx-sender,
                    title: title,
                    description: description,
                    funding-goal: funding-goal,
                    amount-raised: u0,
                    deadline: deadline,
                    status: "active",
                    created-at: block-height,
                    last-updated: block-height
                  }
                )
                (var-set total-projects (+ (var-get total-projects) u1))
                (ok true)
              )
            )
          )
        )
      )
    )
  )
)

(define-public (contribute (project-id (string-ascii 50)) (amount uint))
  (match (map-get? projects {project-id: project-id})
    project
    (if (not (is-eq (get status project) "active"))
      (err ERR-INVALID-PROJECT)
      (if (> block-height (get deadline project))
        (err ERR-DEADLINE-PASSED)
        (if (<= amount u0)
          (err ERR-INVALID-AMOUNT)
          (let ((current-raised (get amount-raised project))
                (new-raised (+ current-raised amount)))
            (try! (stx-transfer? amount tx-sender (as-contract tx-sender)))
            (map-set contributions
              {project-id: project-id, contributor: tx-sender}
              {amount: amount, timestamp: block-height}
            )
            (map-set projects
              {project-id: project-id}
              (merge project {
                amount-raised: new-raised,
                last-updated: block-height,
                status: (if (>= new-raised (get funding-goal project)) "funded" "active")
              })
            )
            (if (>= new-raised (get funding-goal project))
              (var-set total-funded (+ (var-get total-funded) u1))
              true
            )
            (ok true)
          )
        )
      )
    )
    (err ERR-INVALID-PROJECT)
  )
)

(define-public (submit-milestone (project-id (string-ascii 50)) (description (string-utf8 200)) (funds-to-release uint))
  (match (map-get? projects {project-id: project-id})
    project
    (if (not (is-eq (get creator project) tx-sender))
      (err ERR-UNAUTHORIZED)
      (if (not (is-eq (get status project) "funded"))
        (err ERR-NOT-FUNDED)
        (if (<= funds-to-release u0)
          (err ERR-INVALID-AMOUNT)
          (if (> funds-to-release (get amount-raised project))
            (err ERR-INVALID-AMOUNT)
            (if (> (len description) MAX-MILESTONE-LEN)
              (err ERR-INVALID-MILESTONE)
              (let ((counter (default-to u0 (get count (map-get? milestone-counters {project-id: project-id}))))
                    (new-id (+ counter u1)))
                (map-set milestones
                  {project-id: project-id, milestone-id: new-id}
                  {
                    description: description,
                    funds-to-release: funds-to-release,
                    status: "pending",
                    approvals: (list ),
                    approval-count: u0,
                    submitted-at: block-height
                  }
                )
                (map-set milestone-counters {project-id: project-id} {count: new-id})
                (ok new-id)
              )
            )
          )
        )
      )
    )
    (err ERR-INVALID-PROJECT)
  )
)

(define-public (approve-milestone (project-id (string-ascii 50)) (milestone-id uint))
  (if (not (is-verifier tx-sender))
    (err ERR-UNAUTHORIZED)
    (match (map-get? milestones {project-id: project-id, milestone-id: milestone-id})
      milestone
      (if (index-of (get approvals milestone) tx-sender)
        (err ERR-ALREADY-APPROVED)
        (let ((new-approvals (append (get approvals milestone) tx-sender))
              (new-count (+ (get approval-count milestone) u1)))
          (map-set milestones
            {project-id: project-id, milestone-id: milestone-id}
            (merge milestone {
              approvals: new-approvals,
              approval-count: new-count,
              status: (if (>= new-count REQUIRED-APPROVALS) "approved" "pending")
            })
          )
          (if (>= new-count REQUIRED-APPROVALS)
            (match (map-get? projects {project-id: project-id})
              project
              (begin
                (try! (as-contract (stx-transfer? (get funds-to-release milestone) tx-sender (get creator project))))
                (map-set milestones
                  {project-id: project-id, milestone-id: milestone-id}
                  (merge milestone {status: "released"})
                )
                (map-set projects
                  {project-id: project-id}
                  (merge project {last-updated: block-height})
                )
                (ok true)
              )
              (err ERR-INVALID-PROJECT)
            )
            (ok true)
          )
        )
      )
      (err ERR-INVALID-MILESTONE)
    )
  )
)

(define-public (refund-contributors (project-id (string-ascii 50)))
  (match (map-get? projects {project-id: project-id})
    project
    (if (not (is-admin tx-sender))
      (err ERR-UNAUTHORIZED)
      (if (not (is-eq (get status project) "active"))
        (err ERR-INVALID-PROJECT)
        (if (<= block-height (get deadline project))
          (err ERR-DEADLINE-PASSED)
          (begin
            (map-set projects {project-id: project-id} (merge project {status: "failed", last-updated: block-height}))
            ;; Assume off-chain iteration for refunds
            (ok true)
          )
        )
      )
    )
    (err ERR-INVALID-PROJECT)
  )
)

;; Read-Only Functions
(define-read-only (get-project-details (project-id (string-ascii 50)))
  (map-get? projects {project-id: project-id})
)

(define-read-only (get-contribution (project-id (string-ascii 50)) (contributor principal))
  (map-get? contributions {project-id: project-id, contributor: contributor})
)

(define-read-only (get-milestone-details (project-id (string-ascii 50)) (milestone-id uint))
  (map-get? milestones {project-id: project-id, milestone-id: milestone-id})
)

(define-read-only (get-milestone-count (project-id (string-ascii 50)))
  (default-to u0 (get count (map-get? milestone-counters {project-id: project-id})))
)

(define-read-only (is-verifier-active (verifier principal))
  (default-to false (get active (map-get? verifiers {verifier: verifier})))
)

(define-read-only (get-total-projects)
  (var-get total-projects)
)

(define-read-only (get-total-funded)
  (var-get total-funded)
)

(define-read-only (get-admin)
  (var-get admin)
)