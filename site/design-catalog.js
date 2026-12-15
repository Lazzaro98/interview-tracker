// Generic System Design curriculum. Personal progress lives in state.systemDesign, never here.
export const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Topic tuple: [title, short description, { d: difficulty, p: priority, pre: ["group:Title"] }]
export const CATEGORIES = [
  { id: "lld", name: "Low-Level Design", page: "lld", groups: [
    { id: "ood", name: "Object-Oriented Design Fundamentals", difficulty: "Beginner", priority: "High", topics: [
      ["Classes and Objects", "A class defines state and behavior; objects are instances with their own state."],
      ["Encapsulation", "Hide internal state behind a small public interface so invariants stay protected."],
      ["Abstraction", "Expose what an object does, not how it does it."],
      ["Inheritance", "Derive a class from a base class to reuse and specialize behavior (an is-a relationship)."],
      ["Polymorphism", "One interface, type-specific behavior — in C++ usually through virtual functions.", { pre: ["ood:Inheritance"] }],
      ["Composition vs. Inheritance", "Building behavior by containing objects (has-a) versus deriving from classes (is-a).", { pre: ["ood:Inheritance"] }],
      ["Interfaces and Abstract Classes", "Contracts with no or partial implementation; pure virtual functions in C++.", { pre: ["ood:Abstraction"] }],
      ["Association, Aggregation and Composition", "Kinds of object relationships, from loose references to owned lifetimes."],
      ["Coupling and Cohesion", "How dependent modules are on each other, and how focused each module is."],
      ["Dependency Injection", "Pass dependencies in from outside instead of constructing them internally.", { d: "Intermediate", pre: ["ood:Interfaces and Abstract Classes"] }],
      ["UML Class Diagrams", "Notation for classes, their members and relationships."],
      ["UML Sequence Diagrams", "Notation for the order of messages between objects in one scenario."]
    ] },
    { id: "principles", name: "Software Design Principles", difficulty: "Beginner", priority: "High", topics: [
      ["Single Responsibility Principle", "A class should have one reason to change."],
      ["Open/Closed Principle", "Extend behavior by adding code rather than modifying existing, tested code.", { pre: ["ood:Polymorphism"] }],
      ["Liskov Substitution Principle", "Subtypes must work anywhere their base type is expected, without surprises.", { d: "Intermediate", pre: ["ood:Inheritance"] }],
      ["Interface Segregation Principle", "Prefer several small, client-specific interfaces over one large interface.", { pre: ["ood:Interfaces and Abstract Classes"] }],
      ["Dependency Inversion Principle", "High-level modules depend on abstractions, not on low-level details.", { d: "Intermediate", pre: ["ood:Dependency Injection"] }],
      ["DRY — Don't Repeat Yourself", "Keep each piece of knowledge in one authoritative place."],
      ["KISS — Keep It Simple", "Prefer the simplest design that meets the requirements."],
      ["YAGNI — You Aren't Gonna Need It", "Don't build features or flexibility before they are needed."],
      ["Separation of Concerns", "Split a system so each part addresses a distinct responsibility."],
      ["Composition over Inheritance", "Favor assembling behavior from components over deep class hierarchies.", { pre: ["ood:Composition vs. Inheritance"] }]
    ] },
    { id: "creational", name: "Creational Design Patterns", difficulty: "Intermediate", priority: "Medium", kind: "pattern", topics: [
      ["Factory Method", "Let a method or subclass decide which concrete class to create.", { p: "High" }],
      ["Abstract Factory", "Create families of related objects without naming their concrete classes.", { pre: ["creational:Factory Method"] }],
      ["Builder", "Construct a complex object step by step, separate from its representation.", { p: "High" }],
      ["Singleton", "A single instance with a global access point — and why it is often discouraged.", { p: "High" }],
      ["Prototype", "Create new objects by cloning an existing instance.", { p: "Low" }]
    ] },
    { id: "structural", name: "Structural Design Patterns", difficulty: "Intermediate", priority: "Medium", kind: "pattern", topics: [
      ["Adapter", "Convert one interface into another that clients expect.", { p: "High" }],
      ["Decorator", "Add responsibilities to an object dynamically by wrapping it.", { p: "High" }],
      ["Facade", "Provide a simple interface over a complex subsystem.", { p: "High" }],
      ["Proxy", "A stand-in that controls access to another object: lazy, remote or protective."],
      ["Composite", "Treat individual objects and trees of objects uniformly."],
      ["Bridge", "Separate an abstraction from its implementation so both can vary.", { d: "Advanced", p: "Low" }],
      ["Flyweight", "Share common state between many fine-grained objects to save memory.", { d: "Advanced", p: "Low" }]
    ] },
    { id: "behavioral", name: "Behavioral Design Patterns", difficulty: "Intermediate", priority: "Medium", kind: "pattern", topics: [
      ["Strategy", "Encapsulate interchangeable algorithms behind a common interface.", { p: "High" }],
      ["Observer", "Notify dependent objects automatically when a subject changes.", { p: "High" }],
      ["State", "Change an object's behavior when its internal state changes.", { p: "High" }],
      ["Command", "Encapsulate a request as an object so it can be queued, logged or undone.", { p: "High" }],
      ["Chain of Responsibility", "Pass a request along a chain of handlers until one handles it."],
      ["Template Method", "Define an algorithm skeleton and let subclasses fill in steps."],
      ["Iterator", "Traverse a collection without exposing its representation."],
      ["Mediator", "Centralize communication between objects to reduce direct dependencies."],
      ["Visitor", "Add operations to an object structure without changing its classes.", { d: "Advanced", p: "Low" }],
      ["Memento", "Capture and restore an object's state without breaking encapsulation.", { p: "Low" }],
      ["Interpreter", "Represent and evaluate sentences of a small language.", { d: "Advanced", p: "Low" }]
    ] },
    { id: "concurrency", name: "Concurrency and Multithreading", difficulty: "Intermediate", priority: "High", topics: [
      ["Processes vs. Threads", "Isolated address spaces versus threads sharing memory in one process.", { d: "Beginner" }],
      ["Thread Lifecycle", "Creating, running, blocking, joining and terminating a thread.", { d: "Beginner" }],
      ["Shared State", "Data accessed by several threads — the root of most concurrency bugs."],
      ["Race Conditions", "Results depend on unsynchronized timing of concurrent operations.", { pre: ["concurrency:Shared State"] }],
      ["Critical Sections", "Code that must not be executed by more than one thread at a time.", { pre: ["concurrency:Race Conditions"] }],
      ["Mutexes", "Locks providing mutual exclusion: std::mutex, lock_guard, unique_lock.", { pre: ["concurrency:Critical Sections"] }],
      ["Semaphores", "Counters that limit how many threads may use a resource at once."],
      ["Atomic Operations", "Indivisible operations and compare-and-swap; std::atomic and memory ordering.", { d: "Advanced" }],
      ["Condition Variables", "Let threads wait efficiently until a condition becomes true.", { pre: ["concurrency:Mutexes"] }],
      ["Deadlocks", "Threads waiting on each other forever; necessary conditions and prevention.", { pre: ["concurrency:Mutexes"] }],
      ["Livelocks", "Threads keep reacting to each other but make no progress."],
      ["Starvation", "A thread never gets the resources it needs to proceed."],
      ["Thread Safety", "Guaranteeing correct behavior when code is called concurrently."],
      ["Thread Pools", "Reuse a fixed set of worker threads to execute queued tasks."],
      ["Producer–Consumer Pattern", "Decouple producers and consumers with a shared bounded buffer.", { pre: ["concurrency:Condition Variables"] }],
      ["Readers–Writers Pattern", "Concurrent readers, exclusive writers; std::shared_mutex."],
      ["Futures and Promises", "Handles for results available later: std::future, std::promise, std::async."],
      ["Concurrent Data Structures", "Containers designed for safe concurrent access, lock-based or lock-free.", { d: "Advanced" }]
    ] }
  ] },
  { id: "hld", name: "High-Level Design", page: "hld", groups: [
    { id: "networking", name: "Networking Fundamentals", difficulty: "Beginner", priority: "High", topics: [
      ["Client–Server Architecture", "Clients send requests; servers own resources and respond."],
      ["IP Addresses and Ports", "How hosts are addressed and how ports identify processes on a host."],
      ["TCP vs. UDP", "Reliable ordered byte streams versus lightweight connectionless datagrams."],
      ["DNS", "Resolves names to IP addresses through a hierarchy of servers and caches."],
      ["HTTP and HTTPS", "The web's request/response protocol, and its encrypted form."],
      ["HTTP/1.1, HTTP/2 and HTTP/3", "Protocol evolution: keep-alive, multiplexing, and QUIC over UDP.", { d: "Intermediate", p: "Medium" }],
      ["TLS", "Encryption and authentication for connections; handshake and certificates.", { d: "Intermediate" }],
      ["Forward Proxy", "An intermediary that acts on behalf of clients.", { p: "Medium" }],
      ["Reverse Proxy", "An intermediary in front of servers: routing, TLS termination, caching."],
      ["Connection Pooling", "Reuse established connections instead of opening one per request.", { d: "Intermediate" }]
    ] },
    { id: "apis", name: "APIs and Communication", difficulty: "Beginner", priority: "High", topics: [
      ["REST APIs", "Resource-oriented HTTP APIs using standard methods and status codes."],
      ["API Design Principles", "Consistent naming, idempotency, error handling and evolvability.", { d: "Intermediate" }],
      ["gRPC", "Contract-first RPC over HTTP/2 using Protocol Buffers and streaming.", { d: "Intermediate", p: "Medium" }],
      ["GraphQL", "Clients query exactly the fields they need from a typed schema.", { d: "Intermediate", p: "Low" }],
      ["Synchronous Communication", "The caller waits for the response; simple but couples availability."],
      ["Asynchronous Communication", "The caller continues without waiting — via queues, events or callbacks."],
      ["WebSockets", "Full-duplex persistent connection between client and server.", { d: "Intermediate" }],
      ["Server-Sent Events", "One-way server-to-client event stream over HTTP.", { d: "Intermediate", p: "Medium" }],
      ["Long Polling", "The client holds a request open until the server has new data.", { p: "Medium" }],
      ["API Gateway", "Single entry point for routing, authentication, rate limiting and aggregation.", { d: "Intermediate" }],
      ["Authentication vs. Authorization", "Proving who you are versus what you are allowed to do."],
      ["API Versioning", "Evolving an API without breaking existing clients.", { p: "Medium" }],
      ["Pagination", "Returning large result sets in pages: offset versus cursor based."]
    ] },
    { id: "scalability", name: "Scalability and Performance Fundamentals", difficulty: "Beginner", priority: "High", topics: [
      ["Vertical Scaling", "Add more CPU, memory or disk to a single machine."],
      ["Horizontal Scaling", "Add more machines and distribute the load across them."],
      ["Stateless vs. Stateful Services", "Whether handling a request depends on data kept on a specific server."],
      ["Latency", "Time taken to serve one request."],
      ["Throughput", "Amount of work completed per unit of time."],
      ["QPS / RPS", "Queries or requests per second — the basic load measure."],
      ["Bandwidth", "Maximum data transfer rate of a network link."],
      ["Performance Bottlenecks", "The component that limits overall system performance.", { d: "Intermediate" }],
      ["Latency Percentiles — P50, P95, P99", "Describing latency distributions and tail latency.", { d: "Intermediate" }],
      ["Capacity Estimation", "Estimating the traffic, storage and compute a system needs.", { d: "Intermediate" }],
      ["Back-of-the-envelope Calculations", "Quick order-of-magnitude math using reference numbers.", { d: "Intermediate", pre: ["scalability:Capacity Estimation"] }]
    ] },
    { id: "lb", name: "Load Balancing", difficulty: "Intermediate", priority: "High", topics: [
      ["Layer 4 vs. Layer 7 Load Balancing", "Balancing transport-level connections versus application-level requests.", { pre: ["networking:TCP vs. UDP"] }],
      ["Round Robin", "Send each new request to the next server in turn.", { d: "Beginner" }],
      ["Weighted Round Robin", "Round robin that favors servers with more capacity.", { d: "Beginner", p: "Medium" }],
      ["Least Connections", "Route to the server with the fewest active connections.", { p: "Medium" }],
      ["Hash-based Routing", "Route by a hash of a key such as client IP or user ID."],
      ["Health Checks", "Probe backends and remove unhealthy ones from rotation."],
      ["Sticky Sessions", "Keep routing one client to the same backend.", { p: "Medium", pre: ["scalability:Stateless vs. Stateful Services"] }],
      ["Global Load Balancing", "Distribute traffic across regions, often with DNS or anycast.", { d: "Advanced", p: "Medium" }]
    ] },
    { id: "databases", name: "Databases and Storage", difficulty: "Intermediate", priority: "High", topics: [
      ["Relational Databases", "Tables, schemas, joins and SQL with strong transactional guarantees.", { d: "Beginner" }],
      ["SQL vs. NoSQL", "Trade-offs between relational and non-relational data stores.", { d: "Beginner" }],
      ["Key-Value Databases", "Simple get/put by key with high performance and easy partitioning."],
      ["Document Databases", "Store semi-structured documents such as JSON."],
      ["Wide-Column Databases", "Rows with flexible column families, built for large write-heavy scale.", { p: "Medium" }],
      ["Graph Databases", "Nodes and edges for relationship-heavy queries.", { p: "Low" }],
      ["Database Indexes", "Auxiliary structures that speed up reads at the cost of writes and storage."],
      ["B-Trees and B+ Trees", "Balanced tree structures behind most relational indexes.", { d: "Advanced", pre: ["databases:Database Indexes"] }],
      ["LSM Trees", "Write-optimized storage: memtables, SSTables and compaction.", { d: "Advanced", p: "Medium", pre: ["databases:Database Indexes"] }],
      ["ACID Properties", "Atomicity, consistency, isolation and durability of transactions."],
      ["Transactions", "Group operations so they succeed or fail as a unit."],
      ["Transaction Isolation Levels", "Read committed, repeatable read, serializable — and their anomalies.", { d: "Advanced", pre: ["databases:Transactions"] }],
      ["Optimistic vs. Pessimistic Locking", "Detect conflicts at commit time versus lock up front."],
      ["MVCC", "Keep multiple row versions so readers don't block writers.", { d: "Advanced", p: "Medium", pre: ["databases:Transaction Isolation Levels"] }],
      ["Database Replication", "Copies of data on multiple nodes for availability and read scaling."],
      ["Leader–Follower Replication", "One leader accepts writes; followers replicate and serve reads.", { pre: ["databases:Database Replication"] }],
      ["Multi-Leader Replication", "Several nodes accept writes and must resolve conflicts.", { d: "Advanced", p: "Medium", pre: ["databases:Leader–Follower Replication"] }],
      ["Leaderless Replication", "Any replica accepts writes; quorums keep data consistent.", { d: "Advanced", p: "Medium", pre: ["databases:Database Replication"] }],
      ["Database Partitioning", "Split data into smaller pieces, horizontally or vertically."],
      ["Database Sharding", "Distribute partitions across multiple database servers.", { pre: ["databases:Database Partitioning"] }],
      ["Range-based vs. Hash-based Sharding", "Choosing shard keys: ordered ranges versus hashed keys.", { pre: ["databases:Database Sharding"] }],
      ["Object Storage", "Flat namespace of blobs with metadata, such as S3 or Azure Blob Storage.", { d: "Beginner" }],
      ["Block Storage", "Raw fixed-size blocks attached to machines as disks.", { d: "Beginner", p: "Medium" }],
      ["File Storage", "Hierarchical shared file systems accessed over a network.", { d: "Beginner", p: "Medium" }],
      ["Write-Ahead Logging", "Log changes before applying them so state can be recovered after a crash.", { d: "Advanced", p: "Medium" }]
    ] },
    { id: "caching", name: "Caching", difficulty: "Intermediate", priority: "High", topics: [
      ["Cache Fundamentals", "Keep frequently used data close to the consumer to cut latency and load.", { d: "Beginner" }],
      ["Local vs. Distributed Cache", "An in-process cache per server versus a shared cache cluster."],
      ["Cache Aside", "The application checks the cache and loads from the database on a miss."],
      ["Read Through", "The cache itself loads missing data from the backing store."],
      ["Write Through", "Writes go to the cache and the store synchronously."],
      ["Write Back", "Writes go to the cache first and are persisted later."],
      ["Write Around", "Writes bypass the cache and go directly to the store.", { p: "Medium" }],
      ["LRU Eviction", "Evict the least recently used entry.", { d: "Beginner" }],
      ["LFU Eviction", "Evict the least frequently used entry.", { p: "Medium" }],
      ["FIFO Eviction", "Evict the oldest inserted entry.", { d: "Beginner", p: "Low" }],
      ["TTL", "Expire entries after a time-to-live.", { d: "Beginner" }],
      ["Cache Invalidation", "Keeping cached data consistent with the source of truth."],
      ["Cache Stampede", "Many requests miss at once and overload the backend.", { d: "Advanced" }],
      ["Cache Penetration", "Requests for non-existent keys repeatedly bypass the cache.", { d: "Advanced", p: "Medium" }],
      ["Hot Keys", "A few keys receive a disproportionate share of traffic.", { d: "Advanced" }],
      ["Redis", "In-memory data store with rich data structures, persistence and replication."],
      ["Memcached", "Simple, multi-threaded in-memory key-value cache.", { p: "Low" }],
      ["Content Delivery Networks", "Edge servers that cache content close to users."]
    ] },
    { id: "messaging", name: "Messaging and Event-Driven Architecture", difficulty: "Intermediate", priority: "High", kind: "distributed", topics: [
      ["Message Queues", "Buffer messages between services so they can work independently.", { d: "Beginner" }],
      ["Producers and Consumers", "Services that publish messages and services that process them.", { d: "Beginner" }],
      ["Publish–Subscribe", "Deliver each message to every interested subscriber."],
      ["Event Streaming", "Durable, ordered, replayable logs of events."],
      ["Topics and Partitions", "Logical channels split into ordered partitions for parallelism."],
      ["Consumer Groups", "Consumers sharing a topic's partitions to scale processing.", { pre: ["messaging:Topics and Partitions"] }],
      ["Message Ordering", "When and how order is guaranteed — usually per partition or key."],
      ["At-most-once Delivery", "Messages may be lost but are never redelivered."],
      ["At-least-once Delivery", "Messages are never lost but may be delivered more than once."],
      ["Exactly-once Semantics", "Effects applied once, usually via idempotency and transactions.", { d: "Advanced", pre: ["messaging:At-least-once Delivery", "ds:Idempotency"] }],
      ["Dead Letter Queues", "Park messages that repeatedly fail processing."],
      ["Backpressure", "Slow producers down when consumers cannot keep up."],
      ["Message Batching", "Group messages to raise throughput at some latency cost.", { p: "Medium" }],
      ["Apache Kafka", "Distributed, partitioned, replicated commit log for event streaming.", { pre: ["messaging:Event Streaming"] }],
      ["RabbitMQ", "Message broker with exchanges, queues and flexible routing.", { p: "Medium" }]
    ] },
    { id: "ds", name: "Distributed Systems Fundamentals", difficulty: "Intermediate", priority: "High", kind: "distributed", topics: [
      ["Distributed Systems Characteristics", "Networked nodes without shared memory or clock, cooperating as one system."],
      ["Partial Failures", "Some components fail while others keep running — often ambiguously."],
      ["CAP Theorem", "During a network partition, choose between consistency and availability."],
      ["PACELC Theorem", "Extends CAP: without partitions, trade latency against consistency.", { d: "Advanced", p: "Medium", pre: ["ds:CAP Theorem"] }],
      ["Strong Consistency", "Every read observes the latest committed write."],
      ["Eventual Consistency", "Replicas converge once new writes stop."],
      ["Causal Consistency", "Causally related operations are seen in the same order by everyone.", { d: "Advanced", p: "Medium" }],
      ["Consistent Hashing", "Map keys to nodes so membership changes move only a few keys."],
      ["Virtual Nodes", "Several ring positions per node for a more even key distribution.", { pre: ["ds:Consistent Hashing"] }],
      ["Quorum", "Overlapping read and write sets (R + W > N) to keep replicas consistent."],
      ["Distributed Locks", "Mutual exclusion across machines, and why it is hard to get right.", { d: "Advanced" }],
      ["Leader Election", "Choosing one node to coordinate work."],
      ["Consensus Algorithms", "Getting nodes to agree on a value despite failures.", { d: "Advanced" }],
      ["Raft", "Understandable consensus through leader election and log replication.", { d: "Advanced", pre: ["ds:Consensus Algorithms", "ds:Leader Election"] }],
      ["Paxos", "The classic consensus protocol: proposers, acceptors and learners.", { d: "Advanced", p: "Low", pre: ["ds:Consensus Algorithms"] }],
      ["Split Brain", "Two nodes both believe they are the leader.", { pre: ["ds:Leader Election"] }],
      ["Clock Synchronization", "Physical clocks drift; NTP and its limits."],
      ["Logical Clocks", "Lamport and vector clocks: ordering events without synchronized time.", { d: "Advanced", p: "Medium", pre: ["ds:Clock Synchronization"] }],
      ["Distributed Transactions", "Atomic updates spanning multiple services or databases.", { d: "Advanced", pre: ["databases:Transactions"] }],
      ["Two-Phase Commit", "Coordinator-driven prepare and commit protocol.", { d: "Advanced", pre: ["ds:Distributed Transactions"] }],
      ["Idempotency", "Repeating an operation has the same effect as doing it once."],
      ["Deduplication", "Detect and discard repeated messages or requests."],
      ["Service Discovery", "How services find the network locations of other services."]
    ] },
    { id: "dsp", name: "Distributed Systems Design Patterns", difficulty: "Intermediate", priority: "Medium", kind: "distributed", topics: [
      ["Retry Pattern", "Repeat failed operations that are likely to be transient.", { p: "High" }],
      ["Exponential Backoff", "Increase the wait between retries to reduce load.", { p: "High", pre: ["dsp:Retry Pattern"] }],
      ["Jitter", "Randomize retry delays to avoid synchronized retry storms.", { pre: ["dsp:Exponential Backoff"] }],
      ["Circuit Breaker", "Stop calling a failing dependency until it recovers.", { p: "High" }],
      ["Bulkhead", "Isolate resources so one failure cannot exhaust everything."],
      ["Timeout", "Bound how long to wait for a response.", { p: "High" }],
      ["Saga", "A sequence of local transactions with compensating actions.", { d: "Advanced", pre: ["ds:Distributed Transactions"] }],
      ["Transactional Outbox", "Record events in the same database transaction as the state change.", { d: "Advanced" }],
      ["CQRS", "Separate models for writes (commands) and reads (queries).", { d: "Advanced" }],
      ["Event Sourcing", "Store state as an append-only sequence of events.", { d: "Advanced" }],
      ["Sidecar", "Run helper functionality next to a service in a separate process.", { p: "Low" }],
      ["Fan-out / Fan-in", "Split work into parallel tasks and aggregate the results."],
      ["Scatter-Gather", "Send a request to many nodes and combine their responses."],
      ["Leader–Follower", "One node coordinates work; others follow and can take over.", { pre: ["ds:Leader Election"] }],
      ["Strangler Fig", "Incrementally replace a legacy system behind a facade.", { p: "Low" }],
      ["Competing Consumers", "Several consumers process messages from one queue in parallel."],
      ["Request Hedging", "Send a duplicate request after a delay to cut tail latency.", { d: "Advanced" }],
      ["Queue-Based Load Leveling", "Use a queue to smooth bursts between producers and a service."]
    ] },
    { id: "reliability", name: "Reliability and Fault Tolerance", difficulty: "Intermediate", priority: "High", topics: [
      ["High Availability", "Keep a service operational despite component failures."],
      ["Redundancy", "Duplicate components to remove single points of failure.", { d: "Beginner" }],
      ["Failover", "Switch to a standby component when the primary fails."],
      ["Fault Isolation", "Contain failures so they affect as little as possible."],
      ["Cascading Failures", "One failure overloads others and spreads through the system."],
      ["Graceful Degradation", "Keep core functionality working when parts fail."],
      ["Load Shedding", "Deliberately reject some work to protect the system under overload."],
      ["Disaster Recovery", "Restoring service after a major outage or loss of a region.", { p: "Medium" }],
      ["RPO and RTO", "Acceptable data loss and acceptable recovery time.", { p: "Medium" }],
      ["SLA, SLO and SLI", "Agreements, objectives and the indicators that measure them."],
      ["Error Budgets", "Allowed unreliability derived from an SLO.", { p: "Medium", pre: ["reliability:SLA, SLO and SLI"] }],
      ["Multi-AZ Architecture", "Spread resources across availability zones in one region."],
      ["Multi-Region Architecture", "Run across regions for resilience and lower latency.", { d: "Advanced", p: "Medium" }],
      ["Chaos Engineering", "Inject failures deliberately to verify resilience.", { p: "Low" }]
    ] },
    { id: "ratelimit", name: "Rate Limiting", difficulty: "Intermediate", priority: "High", topics: [
      ["Fixed Window Counter", "Count requests per fixed time window."],
      ["Sliding Window Log", "Keep request timestamps for precise limiting."],
      ["Sliding Window Counter", "Approximate a sliding window from weighted counts of adjacent windows."],
      ["Token Bucket", "Tokens refill at a steady rate; requests spend them, allowing bursts."],
      ["Leaky Bucket", "Process requests at a constant outflow rate, smoothing bursts."],
      ["Distributed Rate Limiting", "Enforcing limits consistently across many servers.", { d: "Advanced" }],
      ["Throttling", "Slowing down or rejecting clients that exceed agreed usage."]
    ] },
    { id: "architecture", name: "Architecture and Deployment", difficulty: "Intermediate", priority: "Medium", topics: [
      ["Monolithic Architecture", "A single deployable application containing all functionality.", { d: "Beginner" }],
      ["Microservices", "Independently deployable services organized around business capabilities.", { p: "High" }],
      ["Service-Oriented Architecture", "Coarser-grained services communicating through shared contracts.", { p: "Low" }],
      ["Event-Driven Architecture", "Components communicate by producing and reacting to events.", { p: "High" }],
      ["Serverless Architecture", "Run functions on demand without managing servers."],
      ["Containers", "Package an application with its dependencies as an isolated, portable unit.", { d: "Beginner" }],
      ["Container Orchestration", "Scheduling, scaling and healing containers across a cluster."],
      ["Kubernetes Fundamentals", "Pods, deployments, services and the reconciliation loop.", { pre: ["architecture:Container Orchestration"] }],
      ["Rolling Deployments", "Replace instances gradually with the new version."],
      ["Canary Deployments", "Release to a small fraction of traffic before everyone."],
      ["Blue-Green Deployments", "Switch traffic between two identical environments."],
      ["Feature Flags", "Toggle functionality at runtime without redeploying."]
    ] },
    { id: "observability", name: "Observability", difficulty: "Beginner", priority: "Medium", topics: [
      ["Logging", "Record discrete events for debugging and auditing."],
      ["Structured Logging", "Logs as machine-parseable key-value records."],
      ["Metrics", "Numeric measurements aggregated over time: counters, gauges, histograms."],
      ["Distributed Tracing", "Follow one request across services as a tree of spans.", { d: "Intermediate", p: "High" }],
      ["Correlation IDs", "An identifier propagated through calls to connect related logs."],
      ["Monitoring", "Continuously watch system health through dashboards and signals."],
      ["Alerting", "Notify people when symptoms need action — without alert fatigue."],
      ["Health Checks", "Liveness and readiness endpoints that report service health."],
      ["Incident Management", "Detect, mitigate, communicate and learn from outages.", { d: "Intermediate" }]
    ] }
  ] },
  { id: "method", name: "Interview Methodology", page: "problems", groups: [
    { id: "method", name: "System Design Interview Methodology", difficulty: "Intermediate", priority: "High", topics: [
      ["Functional Requirements", "What the system must do: core features and user actions."],
      ["Non-functional Requirements", "Qualities such as scale, latency, availability, consistency and durability."],
      ["Clarifying Questions", "Questions that remove ambiguity before you design."],
      ["Scope Definition", "Agree what is in and out of scope for this interview."],
      ["Capacity Estimation", "Estimate users, QPS, storage and bandwidth to guide decisions.", { pre: ["scalability:Back-of-the-envelope Calculations"] }],
      ["API Design", "Define the main endpoints or interfaces and their contracts.", { pre: ["apis:API Design Principles"] }],
      ["Data Model", "Entities, relationships, access patterns and the storage choice."],
      ["High-Level Architecture", "Draw the main components and the request flow between them."],
      ["Component Selection", "Choose databases, caches and queues — and justify each choice."],
      ["Deep Dives", "Go deeper into the most critical or interesting components."],
      ["Bottleneck Identification", "Find components that limit scale or availability."],
      ["Scaling Strategy", "How each component grows with load."],
      ["Failure Scenarios", "What happens when components, networks or regions fail."],
      ["Reliability Considerations", "Redundancy, retries, timeouts and recovery."],
      ["Security Considerations", "Authentication, authorization, encryption and abuse prevention."],
      ["Design Trade-offs", "Explain the alternatives and why you chose one."],
      ["Communicating Design Decisions", "Structure the conversation, think aloud, and check in with the interviewer."]
    ] }
  ] },
  { id: "ai", name: "AI Infrastructure", page: "ai", groups: [
    { id: "ai", name: "AI Infrastructure — Specialization", difficulty: "Advanced", priority: "Medium", topics: [
      ["Model Training vs. Inference", "Learning weights versus serving predictions — very different workloads.", { d: "Intermediate", p: "High" }],
      ["CPU vs. GPU Workloads", "Why parallel matrix math favors GPUs, and what stays on CPUs.", { d: "Intermediate", p: "High" }],
      ["GPU Memory", "HBM capacity and bandwidth: weights, activations and KV cache must fit.", { p: "High" }],
      ["GPU Resource Allocation", "Assigning whole GPUs, partitions (MIG) or time shares to workloads."],
      ["GPU Scheduling", "Placing jobs on GPUs considering topology, priority and fairness."],
      ["Model Serving", "Exposing a trained model behind an API with predictable latency.", { p: "High" }],
      ["Request Batching", "Group requests to use the GPU more efficiently.", { p: "High" }],
      ["Dynamic Batching", "Form batches on the fly within a latency budget.", { pre: ["ai:Request Batching"] }],
      ["Continuous Batching", "Add and remove sequences from a running batch at token granularity.", { pre: ["ai:Dynamic Batching"] }],
      ["Inference Queues", "Queue, prioritize and admit inference requests."],
      ["Token Streaming", "Send generated tokens to the client as they are produced.", { pre: ["apis:Server-Sent Events"] }],
      ["Throughput vs. Latency in Inference", "Batch size, time-to-first-token and tokens per second trade-offs.", { p: "High" }],
      ["Model Replication", "Run several copies of a model for throughput and availability."],
      ["Model Parallelism", "Split one model across devices: tensor or pipeline parallelism."],
      ["Data Parallelism", "Replicate the model and split data across devices."],
      ["KV Cache", "Cache attention keys and values so each new token avoids recomputation.", { p: "High" }],
      ["Model Loading and Cold Starts", "Time and cost to load weights onto GPUs before serving."],
      ["Autoscaling Inference Services", "Scale GPU replicas with demand despite slow startup.", { pre: ["ai:Model Loading and Cold Starts"] }],
      ["Multi-tenant Inference", "Serve many customers or models on shared GPUs with isolation and fairness."],
      ["GPU Utilization", "Measure and improve how busy expensive GPUs actually are."],
      ["Fault Tolerance in AI Infrastructure", "Handle GPU, node and job failures: checkpoints, retries, failover."]
    ] }
  ] }
];

// Problem tuple: [title, short prompt without a solution, related concepts]
export const PROBLEM_GROUPS = [
  { type: "LLD", level: "Beginner", problems: [
    ["Design Parking Lot", "Model a parking lot with levels, spot types, vehicles, tickets and payment.", ["ood:Classes and Objects", "principles:Single Responsibility Principle", "ood:UML Class Diagrams"]],
    ["Design Tic-Tac-Toe", "Model an N×N game with players, moves, turns and win detection.", ["ood:Classes and Objects", "ood:Encapsulation"]],
    ["Design Library Management System", "Model books, copies, members, loans, reservations and fines.", ["ood:Association, Aggregation and Composition", "ood:UML Class Diagrams"]],
    ["Design Vending Machine", "Model product selection, payment, change and dispensing across machine states.", ["behavioral:State", "ood:Polymorphism"]]
  ] },
  { type: "LLD", level: "Intermediate", problems: [
    ["Design Elevator System", "Model several elevators, floor and cabin requests, and a dispatching policy.", ["behavioral:State", "behavioral:Strategy", "ood:UML Sequence Diagrams"]],
    ["Design Splitwise", "Model users, groups, shared expenses, split types and balances.", ["ood:Classes and Objects", "behavioral:Strategy"]],
    ["Design Logging Framework", "A logger with levels, formatters and multiple output destinations.", ["behavioral:Chain of Responsibility", "creational:Singleton", "concurrency:Thread Safety"]],
    ["Design Notification System", "Classes that send notifications over several channels according to user preferences.", ["behavioral:Observer", "creational:Factory Method", "principles:Open/Closed Principle"]],
    ["Design Thread-Safe Blocking Queue", "A bounded queue whose put and take block safely across threads.", ["concurrency:Mutexes", "concurrency:Condition Variables", "concurrency:Producer–Consumer Pattern"]]
  ] },
  { type: "LLD", level: "Advanced", problems: [
    ["Design In-Memory Key-Value Store with TTL", "Support get, set and delete with per-key expiration and concurrent access.", ["caching:TTL", "concurrency:Readers–Writers Pattern", "concurrency:Thread Safety"]],
    ["Design Task Scheduler", "Run one-off and recurring tasks at the right time on worker threads.", ["concurrency:Thread Pools", "concurrency:Condition Variables", "behavioral:Command"]],
    ["Design Thread Pool", "Execute submitted tasks on a fixed set of worker threads with clean shutdown.", ["concurrency:Thread Pools", "concurrency:Futures and Promises", "concurrency:Producer–Consumer Pattern"]]
  ] },
  { type: "HLD", level: "Beginner", problems: [
    ["Design URL Shortener", "Turn long URLs into short links and redirect at high read volume.", ["method:Capacity Estimation", "databases:Key-Value Databases", "caching:Cache Aside"]],
    ["Design Rate Limiter", "Limit how many requests each client can make over time, across servers.", ["ratelimit:Token Bucket", "ratelimit:Distributed Rate Limiting", "caching:Redis"]],
    ["Design Pastebin", "Store text snippets and share them through unique links, with optional expiry.", ["databases:Object Storage", "caching:TTL"]]
  ] },
  { type: "HLD", level: "Intermediate", problems: [
    ["Design Notification Service", "Deliver push, email and SMS notifications reliably at scale.", ["messaging:Message Queues", "dsp:Retry Pattern", "ds:Idempotency"]],
    ["Design WhatsApp", "One-to-one and group messaging with delivery receipts and online presence.", ["apis:WebSockets", "messaging:Message Ordering", "databases:Wide-Column Databases"]],
    ["Design Twitter News Feed", "Post short messages and build each user's home timeline.", ["dsp:Fan-out / Fan-in", "caching:Hot Keys", "databases:Database Sharding"]],
    ["Design Dropbox", "Sync files across devices, with sharing and version history.", ["databases:Object Storage", "messaging:Event Streaming"]],
    ["Design Distributed Cache", "A cache cluster that scales horizontally and tolerates node failures.", ["ds:Consistent Hashing", "databases:Database Replication", "caching:LRU Eviction"]],
    ["Design Distributed Job Scheduler", "Run scheduled and on-demand jobs reliably across many workers.", ["ds:Leader Election", "messaging:At-least-once Delivery", "ds:Idempotency"]],
    ["Design Web Crawler", "Crawl a very large number of pages politely and store them for indexing.", ["messaging:Message Queues", "ds:Deduplication", "networking:DNS"]]
  ] },
  { type: "HLD", level: "Advanced", problems: [
    ["Design YouTube", "Upload, process and stream videos to a global audience.", ["caching:Content Delivery Networks", "databases:Object Storage", "messaging:Message Queues"]],
    ["Design Uber", "Match riders with nearby drivers in real time and track trips.", ["apis:WebSockets", "databases:Database Sharding", "ds:Consistent Hashing"]],
    ["Design Distributed Message Queue", "A durable, scalable queue with ordering and delivery guarantees.", ["messaging:Topics and Partitions", "databases:Leader–Follower Replication", "databases:Write-Ahead Logging"]],
    ["Design LLM Inference Service", "Serve large language model requests on GPUs with streamed responses.", ["ai:Model Serving", "ai:Continuous Batching", "ai:Token Streaming"]],
    ["Design GPU Cluster Scheduler", "Allocate GPUs in a shared cluster to training and inference jobs.", ["ai:GPU Scheduling", "ai:GPU Resource Allocation", "ai:Multi-tenant Inference"]],
    ["Design PDF-to-Markdown Service", "Convert uploaded PDF documents to Markdown through an API, from single files to large batches.", ["apis:Asynchronous Communication", "messaging:Message Queues", "databases:Object Storage"]]
  ] }
];

export const BASIC_PATTERNS = ["creational:Factory Method", "creational:Builder", "creational:Singleton", "structural:Adapter",
  "structural:Decorator", "structural:Facade", "behavioral:Strategy", "behavioral:Observer", "behavioral:State", "behavioral:Command"];

export const PHASES = [
  { id: "phase-1", title: "LLD Foundations", items: [
    { label: "Object-Oriented Design", groups: ["ood"] },
    { label: "SOLID and Software Design Principles", groups: ["principles"] },
    { label: "Basic Design Patterns", topics: BASIC_PATTERNS }] },
  { id: "phase-2", title: "Practical LLD", items: [
    { label: "Remaining Design Patterns", groups: ["creational", "structural", "behavioral"], exclude: BASIC_PATTERNS },
    { label: "Concurrency and Multithreading", groups: ["concurrency"] },
    { label: "Practical LLD Problems", problems: "LLD" }] },
  { id: "phase-3", title: "HLD Building Blocks", items: [
    { label: "Networking", groups: ["networking"] }, { label: "APIs", groups: ["apis"] },
    { label: "Scalability", groups: ["scalability"] }, { label: "Load Balancing", groups: ["lb"] },
    { label: "Databases", groups: ["databases"] }, { label: "Caching", groups: ["caching"] }] },
  { id: "phase-4", title: "Distributed Systems", items: [
    { label: "Messaging", groups: ["messaging"] }, { label: "Distributed Systems Fundamentals", groups: ["ds"] },
    { label: "Distributed Design Patterns", groups: ["dsp"] }, { label: "Reliability", groups: ["reliability"] },
    { label: "Rate Limiting", groups: ["ratelimit"] }, { label: "Observability", groups: ["observability"] },
    { label: "Architecture and Deployment", groups: ["architecture"] }] },
  { id: "phase-5", title: "Practical System Design", items: [
    { label: "Interview Methodology", groups: ["method"] },
    { label: "Beginner HLD Problems", problems: "HLD", level: "Beginner" },
    { label: "Intermediate HLD Problems", problems: "HLD", level: "Intermediate" },
    { label: "Advanced HLD Problems", problems: "HLD", level: "Advanced" }] },
  { id: "phase-6", title: "AI Infrastructure and Company-Specific Preparation", items: [
    { label: "AI Infrastructure", groups: ["ai"] },
    { label: "Company-specific System Design questions", special: "company" },
    { label: "Mock interviews", special: "mocks" }] }
];

export const RESOURCES = [
  { id: "res-refactoring-guru", title: "Refactoring Guru — Design Patterns", type: "Website", url: "https://refactoring.guru/design-patterns", author: "", notes: "", linkGroups: ["creational", "structural", "behavioral"] },
  { id: "res-hello-interview", title: "Hello Interview", type: "Website", url: "https://www.hellointerview.com/", author: "", notes: "" },
  { id: "res-design-gurus", title: "Design Gurus", type: "Course", url: "https://www.designgurus.io/", author: "", notes: "" },
  { id: "res-bytebytego", title: "ByteByteGo", type: "Website", url: "https://bytebytego.com/", author: "", notes: "" },
  { id: "res-system-design-primer", title: "System Design Primer", type: "Documentation", url: "https://github.com/donnemartin/system-design-primer", author: "", notes: "" },
  { id: "res-ddia", title: "Designing Data-Intensive Applications", type: "Book", url: "", author: "Martin Kleppmann", notes: "" }
];

export const INTRO = [
  ["What is System Design?", "System Design is deciding how software is structured so it meets its requirements: which parts exist, what each is responsible for, how they communicate, and where data lives. It spans the inside of one program up to many services working together."],
  ["Why is System Design important?", "Most real problems are not one algorithm but many components that must stay correct, fast and available as usage grows. Good design keeps a system understandable, changeable and reliable; interviews use it to see how you reason about trade-offs at a senior level."],
  ["What is Low-Level Design?", "Low-Level Design (LLD) is the design inside one component: classes, interfaces, relationships, data structures and concurrency. In interviews you typically model a domain (a parking lot, an elevator) and write clean, extensible C++."],
  ["What is High-Level Design?", "High-Level Design (HLD) is the architecture of a whole system: services, APIs, databases, caches, queues and how requests flow between them. In interviews you design something like a URL shortener or a chat app for a given scale."],
  ["What is the difference between LLD and HLD?", "LLD zooms in on code structure — objects and their collaboration. HLD zooms out to components and infrastructure — boxes and arrows, data flow, scaling and failure handling. HLD decides which components exist; LLD decides how one of them is built."],
  ["What are Design Patterns?", "Named, reusable solutions to recurring design problems, such as Strategy, Observer or Factory Method. They give you a shared vocabulary and proven structures for LLD; distributed patterns such as Retry or Circuit Breaker do the same for HLD."],
  ["What are Distributed Systems?", "Systems in which multiple machines cooperate over a network. Networks are unreliable and machines fail independently, so distributed systems theory covers consistency, replication, consensus and failure handling — the foundations behind HLD at scale."],
  ["How are these areas connected?", "Object-oriented principles and design patterns produce good LLD. Building blocks (networking, databases, caching, messaging) combined with distributed systems theory produce good HLD. Interview problems ask you to apply both with a repeatable method."],
  ["What is expected in a System Design interview?", "Clarify requirements, estimate scale, define APIs and a data model, sketch the architecture, then go deep on bottlenecks, failures and trade-offs. Interviewers value structured communication and justified decisions more than a single \"correct\" answer."],
  ["How should a beginner approach learning System Design?", "Learn the vocabulary first, then each building block on its own, then combine them in practice problems. Explain every topic aloud in your own words, write short notes, and revisit topics with spaced review. Breadth first, depth later — and practice early, before everything feels finished."]
];
